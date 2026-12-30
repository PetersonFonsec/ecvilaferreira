// Baixa da Delivery API do Orbia o conteúdo publicado do site antes do build.
// Uso: ORBIA_DELIVERY_API_KEY=orbia_... node scripts/orbia-baixar-conteudo.mjs
// Opcional: ORBIA_API_URL (padrão https://api.orbiacms.com.br).
//
// Grava src/data/orbia.json e as imagens em public/conteudo/ (em WebP, em vários tamanhos, e
// uma versão 1200×630 para compartilhamento). As URLs de mídia do Orbia são assinadas e expiram
// em minutos, por isso o site serve cópias próprias.
//
// Sem ORBIA_DELIVERY_API_KEY (dev local, CI), o site usa o conteúdo de exemplo de
// src/data/fallback.ts. Na produção da Vercel (VERCEL_ENV=production) a chave é obrigatória e
// qualquer falha da API ou de uma imagem interrompe o build: o deploy anterior continua no ar.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

import { montarConteudo, trocarMidias } from './orbia/conteudo.mjs';
import { clienteEntrega } from './orbia/entrega.mjs';
import { SLUGS } from './orbia/modelos.mjs';

const SAIDA = 'src/data/orbia.json';
const PASTA = 'public/conteudo';
const URL_PUBLICA = '/conteudo';
const LARGURAS = [400, 640, 960, 1280, 1600];

const chave = process.env.ORBIA_DELIVERY_API_KEY?.trim();
const baseUrl = process.env.ORBIA_API_URL?.trim() || 'https://api.orbiacms.com.br';

rmSync(SAIDA, { force: true });
rmSync(PASTA, { recursive: true, force: true });

if (!chave) {
  if (process.env.VERCEL_ENV === 'production') {
    console.error('✗ ORBIA_DELIVERY_API_KEY não definida na produção da Vercel. O deploy anterior continua no ar.');
    process.exit(1);
  }
  console.log('ORBIA_DELIVERY_API_KEY não definida: usando o conteúdo de exemplo (src/data/fallback.ts).');
  process.exit(0);
}

async function baixar(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`download de imagem respondeu ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Gera os tamanhos de uma imagem e devolve os dados que o site usa. */
async function processar(id, bytes) {
  // Aplica a orientação EXIF uma vez; daí em diante as medidas são as da imagem já girada.
  const { data: girada, info } = await sharp(bytes, { failOn: 'none' }).rotate().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const larguras = [...new Set([...LARGURAS.filter((w) => w < width), Math.min(width, LARGURAS.at(-1))])];
  const variantes = [];
  for (const largura of larguras) {
    const arquivo = `${id}-${largura}.webp`;
    await sharp(girada).resize({ width: largura, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(PASTA, arquivo));
    variantes.push({ largura, url: `${URL_PUBLICA}/${arquivo}` });
  }
  const og = `${id}-og.jpg`;
  await sharp(girada).resize(1200, 630, { fit: 'cover' }).flatten({ background: '#ffffff' }).jpeg({ quality: 72, mozjpeg: true }).toFile(join(PASTA, og));
  const principal = variantes.filter((v) => v.largura <= 1280).at(-1) ?? variantes[0];
  return { url: principal.url, width, height, variantes, og: `${URL_PUBLICA}/${og}` };
}

try {
  const cliente = clienteEntrega({ baseUrl, chave });
  const registros = {};
  for (const slug of SLUGS) registros[slug] = await cliente.todos(slug);

  const { conteudo, midias, avisos } = montarConteudo(registros);
  for (const aviso of avisos) console.warn(`⚠ ${aviso}`);

  mkdirSync(PASTA, { recursive: true });
  const imagens = new Map();
  for (const [id, { url }] of midias) imagens.set(id, await processar(id, await baixar(url)));

  const final = trocarMidias(conteudo, (id, alt) => ({ ...imagens.get(id), alt: alt ?? '' }));
  writeFileSync(SAIDA, JSON.stringify(final, null, 2) + '\n');

  const total = Object.values(registros).reduce((n, l) => n + l.length, 0);
  console.log(`✓ Orbia: ${total} registros publicados, ${imagens.size} imagens.`);
} catch (erro) {
  // A mensagem nunca contém a chave nem URLs assinadas.
  console.error(`✗ Não consegui ler o conteúdo do Orbia: ${erro.message}`);
  process.exit(1);
}
