export type Papel = "colaborador" | "gestora";

export interface Perfil {
  id: string;
  nome: string;
  email: string | null;
  papel: Papel;
  ativo: boolean;
}

export type Etapa =
  | "elaboracao"
  | "enviado_licitacao"
  | "retornou_licitacao"
  | "revisao_orcamento"
  | "concluido";

export interface Processo {
  id: string;
  numero: string | null;
  titulo: string;
  tipo: string;
  responsavel_id: string;
  etapa: Etapa;
  status: "pendente" | "resolvido";
  data_orcamento: string | null;
  data_envio_licitacao: string | null;
  data_retorno_licitacao: string | null;
  resultado_revisao: "mantido" | "atualizado" | null;
  valor: number | null;
  observacoes: string | null;
  etapa_alterada_em: string;
  criado_em: string;
  atualizado_em: string;
}

export interface Anexo {
  id: string;
  processo_id: string;
  nome_arquivo: string;
  caminho: string;
  categoria: string;
  tamanho: number | null;
  tipo_mime: string | null;
  enviado_por: string | null;
  criado_em: string;
}

export interface EventoHistorico {
  id: number;
  processo_id: string;
  usuario_id: string | null;
  acao: string;
  criado_em: string;
}

export const ETAPAS: { id: Etapa; nome: string }[] = [
  { id: "elaboracao", nome: "Em elaboração" },
  { id: "enviado_licitacao", nome: "Enviado à licitação" },
  { id: "retornou_licitacao", nome: "Retornou da licitação" },
  { id: "revisao_orcamento", nome: "Revisão do orçamento" },
  { id: "concluido", nome: "Concluído" },
];

export const TIPOS = ["FD", "DP", "Orçamento", "Aditivo", "Ordem de compra", "Outro"];

export const CATEGORIAS_ANEXO = [
  "Orçamento",
  "FD",
  "DP",
  "Aditivo",
  "Ordem de compra",
  "Retorno da licitação",
  "Outro",
];

/** Dias sem mudar de etapa a partir dos quais o processo é considerado parado. */
export const DIAS_PARADO = 15;

export function nomeEtapa(e: Etapa) {
  return ETAPAS.find((x) => x.id === e)?.nome ?? e;
}

export function diasDesde(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function estaParado(p: Processo) {
  return p.etapa !== "concluido" && diasDesde(p.etapa_alterada_em) >= DIAS_PARADO;
}

export function formatarData(d: string | null) {
  if (!d) return "—";
  const [a, m, dia] = d.slice(0, 10).split("-");
  return `${dia}/${m}/${a}`;
}

export function formatarValor(v: number | null) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
