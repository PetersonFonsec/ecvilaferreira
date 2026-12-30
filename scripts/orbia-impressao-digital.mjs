// Imprime uma impressão digital do conteúdo publicado no Orbia (ids e versões dos registros).
// O workflow .github/workflows/republicar.yml usa isso para disparar um novo deploy só quando
// algo foi publicado, alterado ou despublicado. Não baixa imagens nem grava arquivos.
import { createHash } from 'node:crypto';

import { clienteEntrega } from './orbia/entrega.mjs';
import { SLUGS } from './orbia/modelos.mjs';

const chave = process.env.ORBIA_DELIVERY_API_KEY?.trim();
const baseUrl = process.env.ORBIA_API_URL?.trim() || 'https://api.orbiacms.com.br';

if (!chave) {
  console.error('✗ defina ORBIA_DELIVERY_API_KEY');
  process.exit(1);
}

try {
  const cliente = clienteEntrega({ baseUrl, chave });
  const linhas = [];
  for (const slug of SLUGS) {
    for (const r of await cliente.todos(slug)) linhas.push(`${slug}:${r.id}:${r.version}:${r.contentTypeVersion}`);
  }
  console.log(createHash('sha256').update(linhas.sort().join('\n')).digest('hex'));
} catch (erro) {
  console.error(`✗ Não consegui ler o Orbia: ${erro.message}`);
  process.exit(1);
}
