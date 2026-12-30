/**
 * Camada de conteúdo. As páginas só falam com este arquivo.
 *
 * O conteúdo vem do Orbia: antes do build, scripts/orbia-baixar-conteudo.mjs lê a Delivery API
 * e grava src/data/orbia.json (com as imagens em public/conteudo/). Sem esse arquivo (sem a
 * chave ORBIA_DELIVERY_API_KEY, no desenvolvimento local), usamos o conteúdo de exemplo de
 * src/data/fallback.ts.
 */
import * as fallback from '@/data/fallback';
import type {
  Campanha,
  Configuracoes,
  EventoHistorico,
  Imagem,
  MembroDiretoria,
  NivelPatrocinio,
  Noticia,
  Patrocinador,
  Produto,
  ProjetoSocial,
  StatusCampanha,
} from '@/lib/types';

interface ConfiguracoesOrbia {
  nome?: string;
  slogan?: string;
  descricao?: string;
  fundacao?: number;
  cidade?: string;
  endereco?: string;
  email?: string;
  whatsapp?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  pixChave?: string;
  pixRecebedor?: string;
  pixCidade?: string;
  ogImage?: Imagem;
}

interface ConteudoOrbia {
  configuracoes?: ConfiguracoesOrbia;
  noticias: Noticia[];
  projetos: ProjetoSocial[];
  campanhas: Campanha[];
  produtos: Produto[];
  diretoria: MembroDiretoria[];
  patrocinadores: Patrocinador[];
  historia: EventoHistorico[];
}

// O arquivo só existe quando o build baixou o conteúdo do Orbia.
const arquivos = import.meta.glob<ConteudoOrbia>('/src/data/orbia.json', { eager: true, import: 'default' });
const orbia: ConteudoOrbia | undefined = Object.values(arquivos)[0];

export const usandoOrbia = Boolean(orbia);

const comoPromessa = <T>(valor: T) => Promise.resolve(valor);

export function getConfiguracoes(): Promise<Configuracoes> {
  const base = fallback.configuracoes;
  const c = orbia?.configuracoes;
  if (!c) return comoPromessa(base);
  return comoPromessa({
    nome: c.nome || base.nome,
    slogan: c.slogan || base.slogan,
    descricao: c.descricao || base.descricao,
    fundacao: c.fundacao || base.fundacao,
    cidade: c.cidade || base.cidade,
    endereco: c.endereco,
    email: c.email,
    whatsapp: c.whatsapp || base.whatsapp,
    instagram: c.instagram,
    facebook: c.facebook,
    youtube: c.youtube,
    pix: {
      chave: c.pixChave || base.pix.chave,
      recebedor: c.pixRecebedor || base.pix.recebedor,
      cidade: c.pixCidade || base.pix.cidade,
    },
    ogImage: c.ogImage,
  });
}

export const getProjetos = (): Promise<ProjetoSocial[]> => comoPromessa(orbia ? orbia.projetos : fallback.projetos);

export function getCampanhas(): Promise<Campanha[]> {
  const lista = orbia ? orbia.campanhas : fallback.campanhas;
  // Ativas primeiro, depois "Em breve", depois encerradas.
  const peso: Record<StatusCampanha, number> = { Ativa: 0, 'Em breve': 1, Encerrada: 2 };
  return comoPromessa([...lista].sort((a, b) => peso[a.status] - peso[b.status]));
}

export const getNoticias = (): Promise<Noticia[]> => comoPromessa(orbia ? orbia.noticias : fallback.noticias);

export const getDiretoria = (): Promise<MembroDiretoria[]> => comoPromessa(orbia ? orbia.diretoria : fallback.diretoria);

const ordemNivel: NivelPatrocinio[] = ['Master', 'Ouro', 'Prata', 'Apoiador'];

export function getPatrocinadores(): Promise<Patrocinador[]> {
  const lista = orbia ? orbia.patrocinadores : fallback.patrocinadores;
  return comoPromessa([...lista].sort((a, b) => ordemNivel.indexOf(a.nivel) - ordemNivel.indexOf(b.nivel)));
}

export const getProdutos = (): Promise<Produto[]> => comoPromessa(orbia ? orbia.produtos : fallback.produtos);

export function getHistoria(): Promise<EventoHistorico[]> {
  const lista = orbia ? orbia.historia : fallback.historia;
  return comoPromessa([...lista].sort((a, b) => a.ano - b.ano));
}
