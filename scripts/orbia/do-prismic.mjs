// Converte os documentos do Prismic (modelos antigos de /customtypes, removidos na migração)
// nos dados dos registros do Orbia (scripts/orbia/modelos.mjs). Funções puras, usadas só pela
// migração. Campos vazios são omitidos: o Orbia recusa texto vazio e não guarda opcionais vazios.

import { FOTOS_GALERIA, FOTOS_PRODUTO } from './modelos.mjs';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const int = (v) => (num(v) === undefined ? undefined : Math.trunc(v));
const umDe = (v, opcoes, padrao) => (opcoes.includes(v) ? v : padrao);

function compactar(dados) {
  return Object.fromEntries(Object.entries(dados).filter(([, v]) => v !== undefined && v !== ''));
}

/** URL original da imagem do Prismic, sem os parâmetros de redimensionamento do imgix. */
export function urlImagem(campo) {
  const url = typeof campo?.url === 'string' ? campo.url : '';
  if (!url) return undefined;
  const u = new URL(url);
  u.search = '';
  return u.toString();
}

const linkUrl = (campo) => (typeof campo?.url === 'string' && campo.url ? campo.url : undefined);

/* ---------- Rich text: blocos do Prismic → documento do editor do Orbia (TipTap) ---------- */

function marcasDoTrecho(span) {
  if (span.type === 'strong') return { type: 'bold' };
  if (span.type === 'em') return { type: 'italic' };
  if (span.type === 'hyperlink' && span.data?.url) return { type: 'link', attrs: { href: span.data.url } };
  return undefined;
}

/** Texto com os trechos (negrito, itálico, link) do Prismic → nós de texto com marcas. */
export function textoComMarcas(texto, spans = []) {
  if (!texto) return [];
  const cortes = new Set([0, texto.length]);
  for (const s of spans) {
    cortes.add(Math.max(0, Math.min(texto.length, s.start)));
    cortes.add(Math.max(0, Math.min(texto.length, s.end)));
  }
  const pos = [...cortes].sort((a, b) => a - b);
  const nos = [];
  for (let i = 0; i < pos.length - 1; i++) {
    const [ini, fim] = [pos[i], pos[i + 1]];
    if (ini === fim) continue;
    const marks = spans
      .filter((s) => s.start <= ini && s.end >= fim)
      .map(marcasDoTrecho)
      .filter(Boolean);
    nos.push(marks.length ? { type: 'text', text: texto.slice(ini, fim), marks } : { type: 'text', text: texto.slice(ini, fim) });
  }
  return nos;
}

const NIVEL_TITULO = { heading1: 1, heading2: 1, heading3: 2, heading4: 3, heading5: 3, heading6: 3 };

/** Blocos de rich text do Prismic → { type: 'doc', content } do Orbia, ou undefined se vazio. */
export function richText(blocos) {
  if (!Array.isArray(blocos)) return undefined;
  const content = [];
  let lista;
  for (const b of blocos) {
    const conteudo = textoComMarcas(b.text ?? '', b.spans ?? []);
    const tipoLista = b.type === 'list-item' ? 'bulletList' : b.type === 'o-list-item' ? 'orderedList' : undefined;
    if (tipoLista) {
      if (!lista || lista.type !== tipoLista) {
        lista = { type: tipoLista, content: [] };
        content.push(lista);
      }
      lista.content.push({ type: 'listItem', content: [{ type: 'paragraph', content: conteudo }] });
      continue;
    }
    lista = undefined;
    if (!conteudo.length) continue; // imagens, embeds e parágrafos vazios ficam de fora
    if (NIVEL_TITULO[b.type]) content.push({ type: 'heading', attrs: { level: NIVEL_TITULO[b.type] }, content: conteudo });
    else content.push({ type: 'paragraph', content: conteudo });
  }
  return content.length ? { type: 'doc', content } : undefined;
}

/* ---------- documentos ---------- */

/** Imagens a enviar: { campo, url } por registro. */
function galeria(grupo, maximo, comLegenda) {
  const itens = (Array.isArray(grupo) ? grupo : []).filter((g) => urlImagem(g?.imagem)).slice(0, maximo);
  const imagens = [];
  const dados = {};
  itens.forEach((g, i) => {
    imagens.push({ campo: `foto_${i + 1}`, url: urlImagem(g.imagem), alt: str(g.imagem.alt) });
    if (comLegenda) dados[`legenda_${i + 1}`] = str(g.legenda);
  });
  return { imagens, dados };
}

const img = (campo, nome) => (urlImagem(nome) ? [{ campo, url: urlImagem(nome), alt: str(nome.alt) }] : []);

const conversores = {
  configuracoes(d) {
    return {
      tipo: 'configuracoes',
      dados: {
        nome: str(d.nome) || 'Esporte Clube Vila Ferreira',
        slogan: str(d.slogan),
        descricao: str(d.descricao),
        fundacao: int(d.fundacao),
        cidade: str(d.cidade),
        endereco: str(d.endereco),
        whatsapp: str(d.whatsapp).replace(/\D/g, ''),
        email: str(d.email),
        instagram: linkUrl(d.instagram),
        facebook: linkUrl(d.facebook),
        youtube: linkUrl(d.youtube),
        pix_chave: str(d.pix_chave),
        pix_recebedor: str(d.pix_recebedor),
        pix_cidade: str(d.pix_cidade),
      },
      imagens: img('imagem_compartilhamento', d.imagem_compartilhamento),
    };
  },
  noticia(d, doc) {
    return {
      tipo: 'noticia',
      dados: {
        titulo: str(d.titulo),
        slug: str(doc.uid),
        resumo: str(d.resumo),
        data_publicacao: str(d.data_publicacao),
        categoria: umDe(d.categoria, ['Clube', 'Futebol', 'Comunidade', 'Campanhas'], 'Clube'),
        conteudo: richText(d.conteudo),
      },
      imagens: img('imagem', d.imagem),
    };
  },
  projeto_social(d, doc) {
    const g = galeria(d.galeria, FOTOS_GALERIA, true);
    return {
      tipo: 'projeto-social',
      dados: {
        titulo: str(d.titulo),
        slug: str(doc.uid),
        resumo: str(d.resumo),
        status: umDe(d.status, ['Em andamento', 'Recorrente', 'Concluído'], 'Em andamento'),
        data: str(d.data),
        conteudo: richText(d.conteudo),
        ...g.dados,
      },
      imagens: [...img('imagem', d.imagem), ...g.imagens],
    };
  },
  campanha(d, doc) {
    const g = galeria(d.galeria, FOTOS_GALERIA, true);
    return {
      tipo: 'campanha',
      dados: {
        titulo: str(d.titulo),
        slug: str(doc.uid),
        resumo: str(d.resumo),
        descricao: richText(d.descricao),
        status: umDe(d.status, ['Ativa', 'Em breve', 'Encerrada'], 'Ativa'),
        data_inicio: str(d.data_inicio),
        data_fim: str(d.data_fim),
        meta: num(d.meta),
        arrecadado: num(d.arrecadado),
        chave_pix: str(d.chave_pix),
        resultado: richText(d.resultado),
        ...g.dados,
      },
      imagens: [...img('imagem', d.imagem), ...img('qr_code', d.qr_code), ...g.imagens],
    };
  },
  produto(d, doc) {
    const g = galeria(d.imagens, FOTOS_PRODUTO, false);
    return {
      tipo: 'produto',
      dados: {
        nome: str(d.nome),
        slug: str(doc.uid),
        resumo: str(d.resumo),
        descricao: richText(d.descricao),
        preco: num(d.preco),
        tamanhos: str(d.tamanhos),
        categoria: str(d.categoria),
        esgotado: d.disponivel === false ? true : undefined,
      },
      imagens: g.imagens,
    };
  },
  membro_diretoria(d) {
    return {
      tipo: 'membro-diretoria',
      dados: { nome: str(d.nome), cargo: str(d.cargo), bio: str(d.bio), mandato: str(d.mandato), ordem: int(d.ordem) },
      imagens: img('foto', d.foto),
    };
  },
  patrocinador(d) {
    return {
      tipo: 'patrocinador',
      dados: {
        nome: str(d.nome),
        site: linkUrl(d.site),
        nivel: umDe(d.nivel, ['Master', 'Ouro', 'Prata', 'Apoiador'], 'Apoiador'),
        descricao: str(d.descricao),
        oculto: d.ativo === false ? true : undefined,
      },
      imagens: img('logo', d.logo),
    };
  },
  evento_historico(d) {
    return {
      tipo: 'evento-historico',
      dados: {
        titulo: str(d.titulo),
        ano: int(d.ano),
        descricao: str(d.descricao),
        tipo: umDe(d.tipo, ['Marco', 'Conquista', 'Fundação'], 'Marco'),
      },
      imagens: img('imagem', d.imagem),
    };
  },
};

/**
 * Plano da migração: um item por documento publicado no Prismic.
 * Cada item: { tipo, chave, dados, imagens: [{ campo, url, alt }] }. `chave` é o primeiro campo
 * de texto, que o painel mostra como título do registro.
 */
export function planoDeMigracao(documentos) {
  const itens = [];
  const problemas = [];
  for (const doc of documentos) {
    const converter = conversores[doc.type];
    if (!converter) {
      problemas.push(`tipo desconhecido no Prismic: ${doc.type}`);
      continue;
    }
    const item = converter(doc.data ?? {}, doc);
    item.dados = compactar(item.dados);
    item.chave = item.dados.titulo ?? item.dados.nome;
    if (!item.chave) problemas.push(`${doc.type} ${doc.uid ?? doc.id} sem título ou nome`);
    itens.push(item);
  }
  const vistos = new Set();
  for (const i of itens) {
    const k = `${i.tipo}:${i.chave}`;
    if (vistos.has(k)) problemas.push(`registro repetido: ${k}`);
    vistos.add(k);
  }
  return { itens, problemas };
}
