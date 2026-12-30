// Content Types do site no Orbia, no formato de campos da Management API.
//
// O Orbia não tem listas, grupos nem referências entre registros. Por isso:
// - galerias são campos fixos (foto_1 … foto_6, com legenda_1 … legenda_6);
// - os tamanhos do produto são texto separado por vírgula;
// - "esgotado" e "oculto" são caixas que começam desmarcadas, para um registro novo já
//   aparecer no site sem precisar marcar nada.
//
// O primeiro campo de texto de cada tipo é o título do registro na lista do painel. A migração
// usa esse título para não duplicar registros quando roda de novo.

const SLUG = {
  type: 'text',
  name: 'slug',
  label: 'Endereço (slug)',
  description: 'Opcional. Só letras minúsculas, números e hífens. Vazio = gerado a partir do título.',
  required: false,
  maxLength: 120,
};

const opcoes = (valores) => valores.map((value) => ({ value, label: value }));

/** Campos foto_N / legenda_N de uma galeria com `quantidade` posições. */
export function camposGaleria(quantidade, comLegenda = true) {
  const campos = [];
  for (let i = 1; i <= quantidade; i++) {
    campos.push({ type: 'media', name: `foto_${i}`, label: `Galeria: foto ${i}`, required: false });
    if (comLegenda) campos.push({ type: 'text', name: `legenda_${i}`, label: `Galeria: legenda ${i}`, required: false, maxLength: 200 });
  }
  return campos;
}

export const FOTOS_GALERIA = 6;
export const FOTOS_PRODUTO = 4;

export const CONFIGURACOES = {
  slug: 'configuracoes',
  name: 'Configurações do site',
  description: 'Dados gerais do clube. Publique um único registro.',
  fields: [
    { type: 'text', name: 'nome', label: 'Nome do clube', required: true, maxLength: 120 },
    { type: 'text', name: 'slogan', label: 'Slogan', required: false, maxLength: 200 },
    { type: 'textarea', name: 'descricao', label: 'Descrição curta', description: 'Usada no Google e nas redes sociais.', required: false, maxLength: 400 },
    { type: 'integer', name: 'fundacao', label: 'Ano de fundação', required: false, minimum: 1800, maximum: 2100 },
    { type: 'text', name: 'cidade', label: 'Cidade', description: 'Ex.: São Bernardo do Campo, SP', required: false, maxLength: 120 },
    { type: 'text', name: 'endereco', label: 'Endereço', required: false, maxLength: 200 },
    { type: 'text', name: 'whatsapp', label: 'WhatsApp', description: 'Só números, com DDI e DDD. Ex.: 5511999999999', required: false, maxLength: 20 },
    { type: 'text', name: 'email', label: 'E-mail', required: false, format: 'email', maxLength: 200 },
    { type: 'text', name: 'instagram', label: 'Instagram (link)', required: false, format: 'uri', maxLength: 300 },
    { type: 'text', name: 'facebook', label: 'Facebook (link)', required: false, format: 'uri', maxLength: 300 },
    { type: 'text', name: 'youtube', label: 'YouTube (link)', required: false, format: 'uri', maxLength: 300 },
    { type: 'text', name: 'pix_chave', label: 'PIX: chave', required: false, maxLength: 120 },
    { type: 'text', name: 'pix_recebedor', label: 'PIX: nome do recebedor', description: 'Até 25 letras, sem acento.', required: false, maxLength: 25 },
    { type: 'text', name: 'pix_cidade', label: 'PIX: cidade do recebedor', description: 'Até 15 letras, sem acento.', required: false, maxLength: 15 },
    { type: 'media', name: 'imagem_compartilhamento', label: 'Imagem de compartilhamento', description: 'Aparece quando o link do site é enviado no WhatsApp e nas redes.', required: false },
  ],
};

export const NOTICIA = {
  slug: 'noticia',
  name: 'Notícia',
  description: 'Notícias do clube (/noticias).',
  fields: [
    { type: 'text', name: 'titulo', label: 'Título', required: true, maxLength: 200 },
    SLUG,
    { type: 'textarea', name: 'resumo', label: 'Resumo', required: false, maxLength: 400 },
    { type: 'media', name: 'imagem', label: 'Imagem principal', required: false },
    { type: 'date', name: 'data_publicacao', label: 'Data da notícia', description: 'Vazia = data da publicação.', required: false },
    { type: 'enum', name: 'categoria', label: 'Categoria', required: true, widget: 'select', options: opcoes(['Clube', 'Futebol', 'Comunidade', 'Campanhas']) },
    { type: 'richText', name: 'conteudo', label: 'Texto', required: false },
  ],
};

export const PROJETO = {
  slug: 'projeto-social',
  name: 'Projeto social',
  description: 'Projetos sociais (/projetos).',
  fields: [
    { type: 'text', name: 'titulo', label: 'Título', required: true, maxLength: 200 },
    SLUG,
    { type: 'textarea', name: 'resumo', label: 'Resumo', required: false, maxLength: 400 },
    { type: 'media', name: 'imagem', label: 'Imagem principal', required: false },
    { type: 'enum', name: 'status', label: 'Situação', required: true, widget: 'select', options: opcoes(['Em andamento', 'Recorrente', 'Concluído']) },
    { type: 'date', name: 'data', label: 'Data', required: false },
    { type: 'richText', name: 'conteudo', label: 'Texto', required: false },
    ...camposGaleria(FOTOS_GALERIA),
  ],
};

export const CAMPANHA = {
  slug: 'campanha',
  name: 'Campanha',
  description: 'Campanhas de arrecadação (/campanhas).',
  fields: [
    { type: 'text', name: 'titulo', label: 'Título', required: true, maxLength: 200 },
    SLUG,
    { type: 'textarea', name: 'resumo', label: 'Resumo', required: false, maxLength: 400 },
    { type: 'media', name: 'imagem', label: 'Imagem principal', required: false },
    { type: 'richText', name: 'descricao', label: 'Descrição', required: false },
    { type: 'enum', name: 'status', label: 'Situação', required: true, widget: 'select', options: opcoes(['Ativa', 'Em breve', 'Encerrada']) },
    { type: 'date', name: 'data_inicio', label: 'Início', required: false },
    { type: 'date', name: 'data_fim', label: 'Fim', required: false },
    { type: 'number', name: 'meta', label: 'Meta (R$)', required: false, minimum: 0, maximum: 100000000 },
    { type: 'number', name: 'arrecadado', label: 'Arrecadado (R$)', required: false, minimum: 0, maximum: 100000000 },
    { type: 'text', name: 'chave_pix', label: 'Chave PIX da campanha', description: 'Vazia = chave do clube.', required: false, maxLength: 120 },
    { type: 'media', name: 'qr_code', label: 'QR Code PIX (imagem)', description: 'Vazio = o site gera o QR Code.', required: false },
    { type: 'richText', name: 'resultado', label: 'Resultado', description: 'Preencha quando a campanha acabar.', required: false },
    ...camposGaleria(FOTOS_GALERIA),
  ],
};

export const PRODUTO = {
  slug: 'produto',
  name: 'Produto',
  description: 'Produtos da loja (/loja). A compra é pelo WhatsApp.',
  fields: [
    { type: 'text', name: 'nome', label: 'Nome', required: true, maxLength: 160 },
    SLUG,
    { type: 'textarea', name: 'resumo', label: 'Resumo', required: false, maxLength: 400 },
    { type: 'richText', name: 'descricao', label: 'Descrição', required: false },
    { type: 'number', name: 'preco', label: 'Preço (R$)', description: 'Vazio = "consulte".', required: false, minimum: 0, maximum: 100000 },
    { type: 'text', name: 'tamanhos', label: 'Tamanhos', description: 'Separados por vírgula. Ex.: P, M, G, GG', required: false, maxLength: 200 },
    { type: 'text', name: 'categoria', label: 'Categoria', description: 'Ex.: Vestuário, Acessórios, Torcida', required: false, maxLength: 80 },
    { type: 'boolean', name: 'esgotado', label: 'Esgotado', required: false },
    ...camposGaleria(FOTOS_PRODUTO, false).map((c) => ({ ...c, label: c.label.replace('Galeria: foto', 'Foto') })),
  ],
};

export const MEMBRO_DIRETORIA = {
  slug: 'membro-diretoria',
  name: 'Membro da diretoria',
  description: 'Pessoas da diretoria (/diretoria).',
  fields: [
    { type: 'text', name: 'nome', label: 'Nome', required: true, maxLength: 120 },
    { type: 'text', name: 'cargo', label: 'Cargo', required: true, maxLength: 120 },
    { type: 'media', name: 'foto', label: 'Foto', required: false },
    { type: 'textarea', name: 'bio', label: 'Bio', required: false, maxLength: 1000 },
    { type: 'text', name: 'mandato', label: 'Mandato', description: 'Ex.: 2025–2027', required: false, maxLength: 40 },
    { type: 'integer', name: 'ordem', label: 'Ordem na página', required: false, minimum: 0, maximum: 999 },
  ],
};

export const PATROCINADOR = {
  slug: 'patrocinador',
  name: 'Patrocinador',
  description: 'Patrocinadores e apoiadores (/patrocinadores).',
  fields: [
    { type: 'text', name: 'nome', label: 'Nome', required: true, maxLength: 120 },
    { type: 'media', name: 'logo', label: 'Logo', required: false },
    { type: 'text', name: 'site', label: 'Site (link)', required: false, format: 'uri', maxLength: 300 },
    { type: 'enum', name: 'nivel', label: 'Nível', required: true, widget: 'select', options: opcoes(['Master', 'Ouro', 'Prata', 'Apoiador']) },
    { type: 'textarea', name: 'descricao', label: 'Descrição', required: false, maxLength: 500 },
    { type: 'boolean', name: 'oculto', label: 'Esconder do site', required: false },
  ],
};

export const EVENTO_HISTORICO = {
  slug: 'evento-historico',
  name: 'Evento da história',
  description: 'Linha do tempo (/historia).',
  fields: [
    { type: 'text', name: 'titulo', label: 'Título', required: true, maxLength: 200 },
    { type: 'integer', name: 'ano', label: 'Ano', required: true, minimum: 1800, maximum: 2100 },
    { type: 'textarea', name: 'descricao', label: 'Descrição', required: false, maxLength: 1500 },
    { type: 'media', name: 'imagem', label: 'Imagem', required: false },
    { type: 'enum', name: 'tipo', label: 'Tipo', required: true, widget: 'select', options: opcoes(['Marco', 'Conquista', 'Fundação']) },
  ],
};

/** Todos os Content Types, na ordem em que aparecem no painel. */
export const MODELOS = [CONFIGURACOES, NOTICIA, PROJETO, CAMPANHA, PRODUTO, MEMBRO_DIRETORIA, PATROCINADOR, EVENTO_HISTORICO];
export const SLUGS = MODELOS.map((m) => m.slug);
