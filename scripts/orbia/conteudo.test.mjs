import assert from 'node:assert/strict';
import { test } from 'node:test';

import { montarConteudo, richTextParaHtml, slugificar, trocarMidias } from './conteudo.mjs';

const ID = '01a2c4e5-0000-7000-8000-000000000001';
const midia = (id = ID) => ({ id, url: 'https://exemplo/assinada', mimeType: 'image/jpeg' });

test('texto formatado vira HTML com títulos a partir de h2, listas e links seguros', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Título' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'a <b>', marks: [{ type: 'bold' }] }, { type: 'text', text: ' site', marks: [{ type: 'link', attrs: { href: 'https://x.com' } }] }] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'item' }] }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'perigo', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] },
      { type: 'paragraph' },
    ],
  };
  assert.equal(
    richTextParaHtml(doc),
    '<h2>Título</h2><p><strong>a &lt;b&gt;</strong><a href="https://x.com" target="_blank" rel="noopener noreferrer"> site</a></p><ul><li>item</li></ul><p>perigo</p>',
  );
  assert.equal(richTextParaHtml(undefined), '');
  assert.equal(richTextParaHtml('um\n\ndois'), '<p>um</p><p>dois</p>');
});

test('slug vem do campo ou do título, sem acento e sem repetir', () => {
  assert.equal(slugificar('Festa das Crianças 2026!'), 'festa-das-criancas-2026');
  const { conteudo, avisos } = montarConteudo({
    noticia: [
      { id: 'a', data: { titulo: 'Mutirão no campo', categoria: 'Clube', data_publicacao: '2026-01-02' } },
      { id: 'b', data: { titulo: 'Outra', slug: 'mutirao-no-campo', categoria: 'X', data_publicacao: '2026-03-01' } },
    ],
  });
  assert.deepEqual(conteudo.noticias.map((n) => n.slug), ['mutirao-no-campo-2', 'mutirao-no-campo']);
  assert.equal(conteudo.noticias[0].categoria, 'Clube');
  assert.equal(avisos.length, 1);
});

test('galeria, caixas invertidas e imagens a baixar', () => {
  const { conteudo, midias } = montarConteudo({
    'projeto-social': [{ id: 'p', data: { titulo: 'Escolinha', status: 'Recorrente', foto_2: midia(), legenda_2: 'Treino' } }],
    produto: [{ id: 'x', data: { nome: 'Camisa', esgotado: true, tamanhos: 'P, M ,G', foto_1: { id: 'ruim', url: 'u', mimeType: 'image/jpeg' } } }],
    patrocinador: [
      { id: 's1', data: { nome: 'Visível', nivel: 'Ouro' } },
      { id: 's2', data: { nome: 'Oculto', nivel: 'Ouro', oculto: true } },
    ],
  });
  assert.deepEqual(conteudo.projetos[0].galeria, [{ imagem: { midia: ID, alt: 'Treino' }, legenda: 'Treino' }]);
  assert.equal(conteudo.produtos[0].disponivel, false);
  assert.deepEqual(conteudo.produtos[0].tamanhos, ['P', 'M', 'G']);
  assert.deepEqual(conteudo.produtos[0].imagens, []);
  assert.deepEqual(conteudo.patrocinadores.map((p) => p.nome), ['Visível']);
  assert.deepEqual([...midias.keys()], [ID]);
  assert.equal(conteudo.configuracoes, undefined);
});

test('trocarMidias substitui as referências pelas imagens finais', () => {
  const final = trocarMidias({ a: [{ imagem: { midia: ID, alt: 'x' } }], b: 1 }, (id, alt) => ({ url: `/conteudo/${id}.webp`, alt }));
  assert.deepEqual(final, { a: [{ imagem: { url: `/conteudo/${ID}.webp`, alt: 'x' } }], b: 1 });
});
