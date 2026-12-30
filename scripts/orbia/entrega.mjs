// Cliente mínimo da Delivery API do Orbia. Roda só no build (Node): a chave é um segredo de
// servidor e nunca vai para o navegador.

export class ErroEntrega extends Error {
  constructor(status, codigo, retryAfter) {
    super(`Delivery API respondeu ${status} ${codigo}`);
    this.status = status;
    this.codigo = codigo;
    this.retryAfter = retryAfter;
  }
}

const POR_PAGINA = 100;

export function clienteEntrega({ baseUrl, chave, fetchImpl = fetch, timeoutMs = 15_000, esperaMs = 1_000 }) {
  const base = baseUrl.replace(/\/+$/, '');

  async function pedir(caminho) {
    let res;
    try {
      res = await fetchImpl(`${base}${caminho}`, {
        headers: { Authorization: `Bearer ${chave}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
      });
    } catch {
      throw new ErroEntrega(0, 'falha_de_rede');
    }
    if (res.ok) return res.json();
    let codigo = 'erro_desconhecido';
    try {
      const corpo = await res.json();
      if (typeof corpo?.code === 'string') codigo = corpo.code;
    } catch {
      // corpo não JSON (proxy, CDN)
    }
    throw new ErroEntrega(res.status, codigo, Number(res.headers.get('retry-after')) || undefined);
  }

  /** Uma nova tentativa para rede, 5xx e 429 (respeitando Retry-After até 30 s). Nunca para 4xx. */
  async function get(caminho) {
    for (let tentativa = 0; ; tentativa++) {
      try {
        return await pedir(caminho);
      } catch (erro) {
        const repetir = erro instanceof ErroEntrega && (erro.status === 0 || erro.status >= 500 || erro.status === 429);
        if (!repetir || tentativa >= 1) throw erro;
        const espera = erro.status === 429 ? Math.min(erro.retryAfter ?? 5, 30) * 1000 : esperaMs;
        await new Promise((r) => setTimeout(r, espera));
      }
    }
  }

  /** Todos os registros publicados de um Content Type. Um tipo inexistente conta como vazio. */
  async function todos(slug) {
    const itens = [];
    for (let pagina = 1; ; pagina++) {
      let res;
      try {
        res = await get(`/delivery/v1/content-types/${encodeURIComponent(slug)}/entries?page=${pagina}&pageSize=${POR_PAGINA}`);
      } catch (erro) {
        if (erro instanceof ErroEntrega && erro.codigo === 'content_type_not_found') return [];
        throw erro;
      }
      itens.push(...res.items);
      if (pagina * POR_PAGINA >= res.total || res.items.length === 0) return itens;
    }
  }

  return { todos };
}
