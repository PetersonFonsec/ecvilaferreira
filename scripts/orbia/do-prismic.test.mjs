import assert from 'node:assert/strict';
import { test } from 'node:test';

import { richTextParaHtml } from './conteudo.mjs';
import { planoDeMigracao, richText } from './do-prismic.mjs';

test('rich text do Prismic vira documento do editor do Orbia e volta ao mesmo HTML', () => {
  const doc = richText([
    { type: 'paragraph', text: 'Olá mundo', spans: [{ start: 4, end: 9, type: 'strong' }] },
    { type: 'heading2', text: 'Seção', spans: [] },
    { type: 'list-item', text: 'um', spans: [] },
    { type: 'list-item', text: 'dois', spans: [] },
    { type: 'o-list-item', text: 'três', spans: [{ start: 0, end: 4, type: 'hyperlink', data: { url: 'https://a.b' } }] },
    { type: 'image', url: 'x', text: '' },
  ]);
  assert.equal(
    richTextParaHtml(doc),
    '<p>Olá <strong>mundo</strong></p><h2>Seção</h2><ul><li>um</li><li>dois</li></ul><ol><li><a href="https://a.b" target="_blank" rel="noopener noreferrer">três</a></li></ol>',
  );
  assert.equal(richText([]), undefined);
});

test('plano cobre todos os tipos, inverte as caixas e separa as imagens', () => {
  const img = (n) => ({ url: `https://images.prismic.io/r/${n}.jpg?auto=format`, alt: '' });
  const { itens, problemas } = planoDeMigracao([
    { type: 'produto', uid: 'camisa', data: { nome: 'Camisa', disponivel: false, imagens: [{ imagem: img(1) }, { imagem: {} }] } },
    { type: 'patrocinador', data: { nome: 'Loja', ativo: true, nivel: 'Diamante', site: { url: 'https://loja' } } },
    { type: 'campanha', uid: 'c', data: { titulo: 'C', galeria: [{ imagem: img(2), legenda: 'L' }], status: 'Ativa' } },
  ]);
  assert.deepEqual(problemas, []);
  const [produto, patrocinador, campanha] = itens;
  assert.equal(produto.dados.esgotado, true);
  assert.deepEqual(produto.imagens, [{ campo: 'foto_1', url: 'https://images.prismic.io/r/1.jpg', alt: '' }]);
  assert.deepEqual(patrocinador.dados, { nome: 'Loja', site: 'https://loja', nivel: 'Apoiador' });
  assert.equal(campanha.dados.legenda_1, 'L');
  assert.equal(campanha.chave, 'C');
});
