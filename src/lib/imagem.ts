import type { Imagem } from '@/lib/types';

/**
 * As imagens do Orbia são baixadas no build e convertidas em vários tamanhos
 * (scripts/orbia-baixar-conteudo.mjs). As de exemplo (src/data/fallback.ts) têm um tamanho só.
 */

/** URL do menor tamanho que ainda cobre `largura` pixels. Sem tamanhos gerados, a própria URL. */
export function urlImagem(img: Imagem, largura?: number) {
  const variantes = img.variantes ?? [];
  if (!variantes.length || !largura) return img.url;
  return (variantes.find((v) => v.largura >= largura) ?? variantes[variantes.length - 1]).url;
}

export function srcsetImagem(img: Imagem) {
  if (!img.variantes?.length) return undefined;
  return img.variantes.map((v) => `${v.url} ${v.largura}w`).join(', ');
}

/** Imagem 1200×630 para Open Graph (WhatsApp, Facebook, X). */
export const imagemCompartilhamento = (img: Imagem) => img.og ?? img.url;
