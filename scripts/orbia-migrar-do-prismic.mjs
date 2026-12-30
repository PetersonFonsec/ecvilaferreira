// Migração do conteúdo do Prismic para o Orbia. Pode rodar quantas vezes quiser:
// - cria os Content Types que faltam (scripts/orbia/modelos.mjs);
// - cria e publica os registros que ainda não existem (pelo título);
// - nos registros que já existem, envia só as imagens que estão faltando e publica de novo.
//
//   ORBIA_EMAIL=voce@exemplo.com npm run orbia:migrar
//
// A senha é pedida no terminal (ou venha em ORBIA_PASSWORD). Opções: --sem-imagens, --rascunho.
//
// Variáveis:
//   ORBIA_EMAIL e ORBIA_PASSWORD   conta com acesso de administrador ao projeto
//   ORBIA_ORGANIZATION_ID          padrão: organização "Peterson Simião"
//   ORBIA_PROJECT_ID               padrão: projeto "Vila Ferreira"
//   PRISMIC_REPOSITORY             padrão: ecvilaferreira
//   ORBIA_API_URL                  padrão: https://api.orbiacms.com.br
//
// A senha, os tokens e as URLs assinadas nunca são impressos.
import { createInterface } from 'node:readline/promises';

import { lerPrismic, migrar } from './orbia/migracao.mjs';

const args = new Set(process.argv.slice(2));
const env = (nome, padrao) => process.env[nome]?.trim() || padrao;

const API = env('ORBIA_API_URL', 'https://api.orbiacms.com.br').replace(/\/+$/, '');
const ORG = env('ORBIA_ORGANIZATION_ID', '01a28a3a-fbfc-7b4e-b339-5526bdb34b13');
const PROJETO = env('ORBIA_PROJECT_ID', '01a2c4e5-22fd-7cbd-a6a2-47821b6b3734');
const PRISMIC = env('PRISMIC_REPOSITORY', 'ecvilaferreira');

class ErroApi extends Error {
  constructor(metodo, caminho, status, corpo) {
    const detalhe = corpo?.details ? ` ${JSON.stringify(corpo.details)}` : '';
    super(`${metodo} ${caminho.replace(/\/management\/organizations\/[^/]+\/projects\/[^/]+/, '…')} → ${status} ${corpo?.code ?? ''}${detalhe}`.trim());
    this.status = status;
  }
}

async function bruto(metodo, caminho, corpo, token) {
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Accept: 'application/json',
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  const texto = await res.text();
  let json;
  try {
    json = texto ? JSON.parse(texto) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) throw new ErroApi(metodo, caminho, res.status, json);
  return json;
}

async function senha() {
  if (process.env.ORBIA_PASSWORD) return process.env.ORBIA_PASSWORD;
  const entrada = process.stdin;
  process.stdout.write('Senha do Orbia (não aparece ao digitar): ');
  if (!entrada.isTTY) {
    // Entrada redirecionada: lê uma linha sem eco nenhum.
    const rl = createInterface({ input: entrada, terminal: false });
    const [linha] = await rl[Symbol.asyncIterator]().next().then((r) => [r.value ?? '']);
    rl.close();
    process.stdout.write('\n');
    return linha;
  }
  // Modo raw: o terminal não ecoa nada e cada tecla chega aqui.
  return new Promise((resolve, reject) => {
    let valor = '';
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding('utf8');
    const aoDigitar = (pedaco) => {
      for (const c of pedaco) {
        if (c === '\r' || c === '\n' || c === '\u0004') {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.off('data', aoDigitar);
          process.stdout.write('\n');
          return resolve(valor);
        }
        if (c === '\u0003') {
          entrada.setRawMode(false);
          process.stdout.write('\n');
          return reject(new Error('cancelado'));
        }
        if (c === '\u007f' || c === '\b') valor = valor.slice(0, -1);
        else valor += c;
      }
    };
    entrada.on('data', aoDigitar);
  });
}

async function main() {
  const email = env('ORBIA_EMAIL');
  if (!email) throw new Error('defina ORBIA_EMAIL');

  console.log(`Lendo o Prismic "${PRISMIC}"...`);
  const documentos = await lerPrismic({ repositorio: PRISMIC, token: env('PRISMIC_ACCESS_TOKEN') });
  console.log(`${documentos.length} documentos publicados.`);

  // Cliente "mobile": o refresh token vem no corpo, sem cookie de navegador.
  let sessao = await bruto('POST', '/auth/login', { email, password: await senha(), client: 'mobile' });
  const api = async (metodo, caminho, corpo) => {
    try {
      return await bruto(metodo, caminho, corpo, sessao.accessToken);
    } catch (erro) {
      if (erro.status !== 401) throw erro;
      sessao = await bruto('POST', '/auth/refresh', { refreshToken: sessao.refreshToken, attemptId: crypto.randomUUID().replace(/-/g, '') });
      return bruto(metodo, caminho, corpo, sessao.accessToken);
    }
  };

  try {
    const r = await migrar({
      documentos,
      api,
      projeto: `/management/organizations/${ORG}/projects/${PROJETO}`,
      imagens: !args.has('--sem-imagens'),
      publicar: !args.has('--rascunho'),
    });
    console.log(`\n✓ ${r.criados} criados, ${r.comImagens} completados com imagens, ${r.pulados} já estavam prontos.`);
  } finally {
    await bruto('POST', '/auth/logout', { refreshToken: sessao.refreshToken, sessionId: sessao.sessionId }).catch(() => {});
  }
}

main().catch((erro) => {
  console.error(`✗ Migração interrompida: ${erro.message}`);
  process.exit(1);
});
