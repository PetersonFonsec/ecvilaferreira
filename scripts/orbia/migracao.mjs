// Passos da migração Prismic → Orbia, sem depender de Node: recebem o fetch e uma função que
// chama a Management API já autenticada. Usado por scripts/orbia-migrar-do-prismic.mjs.

import { MODELOS } from './modelos.mjs';
import { planoDeMigracao } from './do-prismic.mjs';

const IMAGENS_ACEITAS = ['image/jpeg', 'image/png', 'image/webp'];

/** Todos os documentos publicados de um repositório do Prismic (Content API v2). */
export async function lerPrismic({ repositorio, token, fetchImpl = fetch }) {
  const base = `https://${repositorio}.cdn.prismic.io/api/v2`;
  const auth = token ? { access_token: token } : {};
  const get = async (url) => {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Prismic respondeu ${res.status}`);
    return res.json();
  };
  const { refs } = await get(`${base}?${new URLSearchParams(auth)}`);
  const ref = refs.find((r) => r.isMasterRef).ref;
  const docs = [];
  for (let page = 1; ; page++) {
    const res = await get(`${base}/documents/search?${new URLSearchParams({ ...auth, ref, pageSize: '100', page: String(page) })}`);
    docs.push(...res.results);
    if (page >= res.total_pages) return docs;
  }
}

/**
 * Cria os Content Types que faltam, envia as imagens, cria e publica os registros.
 * `api(method, path, body)` chama a Management API autenticada; `projeto` é o caminho
 * /management/organizations/{org}/projects/{projeto}. Pula registros cujo título já existe.
 */
export async function migrar({ documentos, api, projeto, fetchImpl = fetch, publicar = true, imagens = true, log = console.log }) {
  const { itens, problemas } = planoDeMigracao(documentos);
  if (problemas.length) throw new Error(`corrija no Prismic antes de migrar: ${problemas.join('; ')}`);

  const listarTodos = async (path) => {
    const itens = [];
    for (let page = 1; ; page++) {
      const res = await api('GET', `${path}?page=${page}&pageSize=100`);
      itens.push(...res.items);
      if (page * 100 >= res.total || res.items.length === 0) return itens;
    }
  };

  const existentes = new Map((await listarTodos(`${projeto}/content-types`)).map((ct) => [ct.slug, ct]));
  const ids = {};
  for (const modelo of MODELOS) {
    const achado = existentes.get(modelo.slug);
    if (achado) {
      ids[modelo.slug] = achado.id;
      log(`= Content Type ${modelo.slug} já existe`);
    } else {
      ids[modelo.slug] = (await api('POST', `${projeto}/content-types`, modelo)).id;
      log(`+ Content Type ${modelo.slug} criado`);
    }
  }

  // Registros que já existem, pelo título (o primeiro campo de texto).
  const existentesPorTipo = {};
  for (const [slug, id] of Object.entries(ids)) {
    existentesPorTipo[slug] = new Map((await listarTodos(`${projeto}/content-types/${id}/entries`)).map((e) => [e.title, e]));
  }

  async function enviarImagem(url, nome) {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`download da imagem de ${nome}: ${res.status}`);
    const mimeType = (res.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!IMAGENS_ACEITAS.includes(mimeType)) {
      log(`⚠ ${nome}: imagem ${mimeType || 'sem tipo'} não aceita pelo Orbia, ficou sem foto`);
      return undefined;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg');
    const envio = await api('POST', `${projeto}/assets/uploads`, { originalName: `${nome}.${ext}`, mimeType, sizeBytes: bytes.length });
    const put = await fetchImpl(envio.uploadUrl, { method: 'PUT', headers: envio.headers, body: bytes });
    if (!put.ok) throw new Error(`envio da imagem de ${nome}: ${put.status}`);
    await api('POST', `${projeto}/assets/uploads/confirm`, { assetId: envio.assetId });
    return { assetId: envio.assetId };
  }

  const nomeArquivo = (item, campo) =>
    `${item.dados.slug || item.chave}-${campo}`.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');

  let criados = 0;
  let pulados = 0;
  let comImagens = 0;
  for (const item of itens) {
    const caminho = `${projeto}/content-types/${ids[item.tipo]}/entries`;
    const existente = existentesPorTipo[item.tipo].get(item.chave);

    if (existente) {
      // Já migrado: só completa as imagens que ficaram faltando.
      const faltam = [];
      if (imagens && item.imagens.length) {
        const atual = await api('GET', `${caminho}/${existente.id}`);
        const dados = atual.draft?.data ?? {};
        faltam.push(...item.imagens.filter((img) => !dados[img.campo]));
        if (faltam.length) {
          const novos = { ...dados };
          for (const img of faltam) {
            const media = await enviarImagem(img.url, nomeArquivo(item, img.campo));
            if (media) novos[img.campo] = media;
          }
          const salvo = await api('PUT', `${caminho}/${existente.id}/draft`, { data: novos, expectedRevision: atual.draft.revision });
          if (publicar) await api('POST', `${caminho}/${existente.id}/publish`, { expectedRevision: salvo.draft.revision });
          comImagens++;
          log(`~ ${item.tipo} "${item.chave}": ${faltam.length} imagem(ns) enviada(s)${publicar ? ' e publicada(s)' : ''}`);
        }
      }
      if (!faltam.length) {
        pulados++;
        log(`= ${item.tipo} "${item.chave}" já existe`);
      }
      continue;
    }

    const dados = { ...item.dados };
    for (const img of imagens ? item.imagens : []) {
      const media = await enviarImagem(img.url, nomeArquivo(item, img.campo));
      if (media) dados[img.campo] = media;
    }
    const registro = await api('POST', caminho, { data: dados });
    if (publicar) await api('POST', `${caminho}/${registro.id}/publish`, { expectedRevision: registro.draft.revision });
    existentesPorTipo[item.tipo].set(item.chave, registro);
    criados++;
    log(`+ ${item.tipo} "${item.chave}"${publicar ? ' publicado' : ' (rascunho)'}`);
  }
  return { criados, comImagens, pulados, total: itens.length };
}
