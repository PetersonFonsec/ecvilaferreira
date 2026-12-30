// Converte os registros publicados na Delivery API do Orbia no formato que o site consome
// (src/lib/types.ts). Funções puras: sem rede e sem disco.
//
// Imagens saem como { midia: <id do arquivo no Orbia>, alt } e a lista `midias` diz o que
// baixar. scripts/orbia-baixar-conteudo.mjs baixa, gera os tamanhos e troca cada { midia } pela
// imagem final, porque as URLs da Delivery API são assinadas e expiram em minutos.

import { FOTOS_GALERIA, FOTOS_PRODUTO } from './modelos.mjs';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const umDe = (v, opcoes, padrao) => (opcoes.includes(v) ? v : padrao);
const data = (v) => (/^\d{4}-\d{2}-\d{2}/.test(str(v)) ? str(v).slice(0, 10) : undefined);
const link = (v) => (/^https?:\/\//i.test(str(v)) ? str(v) : undefined);

const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];

/** Texto → slug de URL (sem acentos, minúsculo, com hífens). */
export function slugificar(texto) {
  return str(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

/* ---------- Texto formatado (documento do editor do Orbia) → HTML ---------- */

const escapar = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hrefSeguro(href) {
  const h = str(href);
  return /^(https?:|mailto:|tel:|\/|#)/i.test(h) ? h : undefined;
}

function texto(no) {
  let html = escapar(no.text ?? '');
  for (const marca of no.marks ?? []) {
    if (marca.type === 'bold') html = `<strong>${html}</strong>`;
    else if (marca.type === 'italic') html = `<em>${html}</em>`;
    else if (marca.type === 'underline') html = `<u>${html}</u>`;
    else if (marca.type === 'link') {
      const href = hrefSeguro(marca.attrs?.href);
      if (!href) continue;
      const externo = /^https?:/i.test(href);
      html = `<a href="${escapar(href)}"${externo ? ' target="_blank" rel="noopener noreferrer"' : ''}>${html}</a>`;
    }
  }
  return html;
}

function filhos(no) {
  return (Array.isArray(no.content) ? no.content : []).map(bloco).join('');
}

function bloco(no) {
  if (!no || typeof no !== 'object') return '';
  switch (no.type) {
    case 'text':
      return texto(no);
    case 'hardBreak':
      return '<br>';
    case 'paragraph': {
      const conteudo = filhos(no);
      return conteudo ? `<p>${conteudo}</p>` : '';
    }
    case 'heading': {
      // "Título 1" do editor vira <h2>: a página já tem o <h1>.
      const nivel = Math.min(4, Math.max(2, (Number(no.attrs?.level) || 1) + 1));
      return `<h${nivel}>${filhos(no)}</h${nivel}>`;
    }
    case 'bulletList':
      return `<ul>${filhos(no)}</ul>`;
    case 'orderedList':
      return `<ol>${filhos(no)}</ol>`;
    case 'listItem': {
      const partes = Array.isArray(no.content) ? no.content : [];
      // Um único parágrafo dentro do item vira texto direto, como no HTML que o site já usava.
      if (partes.length === 1 && partes[0].type === 'paragraph') return `<li>${filhos(partes[0])}</li>`;
      return `<li>${filhos(no)}</li>`;
    }
    case 'blockquote':
      return `<blockquote>${filhos(no)}</blockquote>`;
    case 'doc':
      return filhos(no);
    default:
      return filhos(no);
  }
}

/** Documento do editor → HTML. Aceita também texto simples (vira parágrafos). */
export function richTextParaHtml(valor) {
  if (typeof valor === 'string') {
    return valor
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapar(p).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }
  if (!valor || typeof valor !== 'object') return '';
  return bloco(valor);
}

/* ---------- registros → conteúdo do site ---------- */

/**
 * @param {Record<string, Array<{ id: string, publishedAt?: string, data: Record<string, unknown> }>>} registros
 *   registros publicados por slug do Content Type
 */
export function montarConteudo(registros) {
  const midias = new Map();
  const avisos = [];
  const lista = (slug) => registros[slug] ?? [];

  function imagem(valor, alt) {
    if (!valor || typeof valor !== 'object') return undefined;
    const { id, url, mimeType } = valor;
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id) || typeof url !== 'string') return undefined;
    if (!TIPOS_IMAGEM.includes(mimeType)) {
      avisos.push(`imagem ${id} em formato ${mimeType ?? 'desconhecido'} ignorada (use JPEG, PNG ou WebP)`);
      return undefined;
    }
    midias.set(id.toLowerCase(), { url, mimeType });
    return { midia: id.toLowerCase(), alt: str(alt) };
  }

  function galeria(d, quantidade, altPadrao) {
    const itens = [];
    for (let i = 1; i <= quantidade; i++) {
      const legenda = str(d[`legenda_${i}`]) || undefined;
      const img = imagem(d[`foto_${i}`], legenda ?? altPadrao);
      if (img) itens.push({ imagem: img, legenda });
    }
    return itens;
  }

  /** Slug do registro (ou do título) sem repetir dentro do tipo. */
  function comSlugs(tipo, itens, titulo) {
    const usados = new Set();
    return itens.map((registro) => {
      const base = slugificar(registro.data.slug) || slugificar(titulo(registro.data)) || registro.id.slice(0, 8);
      let slug = base;
      for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
      if (slug !== base) avisos.push(`${tipo}: endereço "${base}" repetido, usado "${slug}"`);
      usados.add(slug);
      return { registro, slug };
    });
  }

  const [cfg] = lista('configuracoes');
  if (lista('configuracoes').length > 1) avisos.push('mais de um registro de Configurações publicado: usando o primeiro');
  const c = cfg?.data ?? {};
  const configuracoes = cfg
    ? {
        nome: str(c.nome) || undefined,
        slogan: str(c.slogan) || undefined,
        descricao: str(c.descricao) || undefined,
        fundacao: num(c.fundacao),
        cidade: str(c.cidade) || undefined,
        endereco: str(c.endereco) || undefined,
        email: str(c.email) || undefined,
        whatsapp: str(c.whatsapp).replace(/\D/g, '') || undefined,
        instagram: link(c.instagram),
        facebook: link(c.facebook),
        youtube: link(c.youtube),
        pixChave: str(c.pix_chave) || undefined,
        pixRecebedor: str(c.pix_recebedor) || undefined,
        pixCidade: str(c.pix_cidade) || undefined,
        ogImage: imagem(c.imagem_compartilhamento, str(c.nome)),
      }
    : undefined;

  const noticias = comSlugs('noticia', lista('noticia'), (d) => d.titulo).map(({ registro, slug }) => {
    const d = registro.data;
    return {
      slug,
      titulo: str(d.titulo),
      resumo: str(d.resumo),
      imagem: imagem(d.imagem, d.titulo),
      data: data(d.data_publicacao) ?? data(registro.publishedAt) ?? new Date().toISOString().slice(0, 10),
      categoria: umDe(str(d.categoria), ['Clube', 'Futebol', 'Comunidade', 'Campanhas'], 'Clube'),
      conteudo: richTextParaHtml(d.conteudo),
    };
  });
  noticias.sort((a, b) => b.data.localeCompare(a.data));

  const projetos = comSlugs('projeto-social', lista('projeto-social'), (d) => d.titulo).map(({ registro, slug }) => {
    const d = registro.data;
    return {
      slug,
      titulo: str(d.titulo),
      resumo: str(d.resumo),
      imagem: imagem(d.imagem, d.titulo),
      status: umDe(str(d.status), ['Em andamento', 'Concluído', 'Recorrente'], 'Em andamento'),
      data: data(d.data),
      conteudo: richTextParaHtml(d.conteudo),
      galeria: galeria(d, FOTOS_GALERIA, str(d.titulo)),
    };
  });
  projetos.sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));

  const campanhas = comSlugs('campanha', lista('campanha'), (d) => d.titulo).map(({ registro, slug }) => {
    const d = registro.data;
    return {
      slug,
      titulo: str(d.titulo),
      resumo: str(d.resumo),
      descricao: richTextParaHtml(d.descricao),
      imagem: imagem(d.imagem, d.titulo),
      meta: num(d.meta) ?? 0,
      arrecadado: num(d.arrecadado) ?? 0,
      dataInicio: data(d.data_inicio),
      dataFim: data(d.data_fim),
      status: umDe(str(d.status), ['Ativa', 'Em breve', 'Encerrada'], 'Ativa'),
      chavePix: str(d.chave_pix) || undefined,
      qrCode: imagem(d.qr_code, `QR Code PIX da campanha ${str(d.titulo)}`),
      galeria: galeria(d, FOTOS_GALERIA, str(d.titulo)),
      resultado: richTextParaHtml(d.resultado),
    };
  });
  campanhas.sort((a, b) => (b.dataInicio ?? '').localeCompare(a.dataInicio ?? ''));

  const produtos = comSlugs('produto', lista('produto'), (d) => d.nome).map(({ registro, slug }) => {
    const d = registro.data;
    return {
      slug,
      nome: str(d.nome),
      resumo: str(d.resumo),
      descricao: richTextParaHtml(d.descricao),
      preco: num(d.preco),
      imagens: galeria(d, FOTOS_PRODUTO, str(d.nome)).map((g) => g.imagem),
      tamanhos: str(d.tamanhos)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      categoria: str(d.categoria) || 'Produtos',
      disponivel: d.esgotado !== true,
    };
  });
  produtos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const diretoria = lista('membro-diretoria')
    .map(({ data: d }) => ({
      nome: str(d.nome),
      cargo: str(d.cargo),
      foto: imagem(d.foto, d.nome),
      bio: str(d.bio) || undefined,
      mandato: str(d.mandato) || undefined,
      ordem: num(d.ordem) ?? 999,
    }))
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'));

  const patrocinadores = lista('patrocinador')
    .filter(({ data: d }) => d.oculto !== true)
    .map(({ data: d }) => ({
      nome: str(d.nome),
      logo: imagem(d.logo, `Logo de ${str(d.nome)}`),
      site: link(d.site),
      nivel: umDe(str(d.nivel), ['Master', 'Ouro', 'Prata', 'Apoiador'], 'Apoiador'),
      descricao: str(d.descricao) || undefined,
    }));

  const historia = lista('evento-historico')
    .map(({ data: d }) => ({
      ano: num(d.ano) ?? 0,
      titulo: str(d.titulo),
      descricao: str(d.descricao),
      imagem: imagem(d.imagem, d.titulo),
      tipo: umDe(str(d.tipo), ['Fundação', 'Conquista', 'Marco'], 'Marco'),
    }))
    .sort((a, b) => a.ano - b.ano);

  return {
    conteudo: { configuracoes, noticias, projetos, campanhas, produtos, diretoria, patrocinadores, historia },
    midias,
    avisos,
  };
}

/** Troca cada { midia, alt } pela imagem final (`resolver(id, alt)`), em qualquer profundidade. */
export function trocarMidias(valor, resolver) {
  if (Array.isArray(valor)) return valor.map((v) => trocarMidias(v, resolver)).filter((v) => v !== undefined);
  if (valor && typeof valor === 'object') {
    if (typeof valor.midia === 'string' && Object.keys(valor).every((k) => k === 'midia' || k === 'alt')) {
      return resolver(valor.midia, valor.alt);
    }
    const saida = {};
    for (const [k, v] of Object.entries(valor)) {
      const novo = trocarMidias(v, resolver);
      if (novo !== undefined) saida[k] = novo;
    }
    return saida;
  }
  return valor;
}
