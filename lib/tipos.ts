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
  | "analise_licitacao"
  | "ajustes"
  | "assinaturas"
  | "aguardando_formalizacao"
  | "providencias"
  | "concluido";

export interface Processo {
  id: string;
  numero: string | null;
  titulo: string;
  modalidade: string;
  documentos: string[];
  documento_final: string | null;
  responsavel_id: string;
  etapa: Etapa;
  status: "pendente" | "resolvido";
  /** Chave "etapa.item" → situação do item. (Valores antigos `true` contam como finalizado.) */
  checklist: Record<string, boolean | EstadoItem | ItemExtra[]>;
  analista_licitacao: string | null;
  fornecedor: string | null;
  valor: number | null;
  resultado_revisao: "mantido" | "atualizado" | null;
  rodadas_ajuste: number;
  data_orcamento: string | null;
  data_envio_licitacao: string | null;
  data_aprovacao_licitacao: string | null;
  data_devolucao_assinados: string | null;
  data_recebimento_final: string | null;
  data_envio_prestador: string | null;
  prazo_entrega: string | null;
  data_conclusao: string | null;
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

export interface EstadoItem {
  status: "pendente" | "finalizado";
  data: string | null;
}

/** Item de checklist criado pela própria pessoa no processo. */
export interface ItemExtra {
  id: string;
  texto: string;
}

export function extras(p: Pick<Processo, "checklist">): ItemExtra[] {
  const v = p.checklist?._extras;
  return Array.isArray(v) ? v : [];
}

export interface ItemChecklist {
  id: string;
  texto: string;
  /** Item só aparece quando o documento final for este (ex.: Ordem de Compra). */
  so?: string;
}

export interface DefEtapa {
  id: Etapa;
  nome: string;
  curto: string;
  descricao: string;
  checklist: ItemChecklist[];
}

/** Fluxo oficial do Apoio Logístico (procedimento de elaboração e tramitação para licitação). */
export const ETAPAS: DefEtapa[] = [
  {
    id: "elaboracao", nome: "Em elaboração", curto: "Elaboração",
    descricao: "Preencher ETP e/ou FD e incluir os respectivos orçamentos.",
    checklist: [],
  },
  {
    id: "analise_licitacao", nome: "Em análise na Licitação", curto: "Análise Licitação",
    descricao: "Processo enviado por e-mail ao setor de Licitação, com Doriellen e Aline em cópia. Aguardando a análise.",
    checklist: [],
  },
  {
    id: "ajustes", nome: "Ajustes solicitados", curto: "Ajustes",
    descricao: "A Licitação pediu ajustes na redação ou no conteúdo. Corrigir e reenviar para análise.",
    checklist: [],
  },
  {
    id: "assinaturas", nome: "Coleta de assinaturas", curto: "Assinaturas",
    descricao: "Licitação aprovou. Recolher as assinaturas pelo Autentique: os links vão primeiro para a Doriellen, que confere e encaminha à Aline ou ao Jordani.",
    checklist: [],
  },
  {
    id: "aguardando_formalizacao", nome: "Aguardando formalização", curto: "Aguard. formalização",
    descricao: "Documentos assinados devolvidos à Licitação. Aguardando o contrato, termo aditivo ou ordem de compra assinado.",
    checklist: [],
  },
  {
    id: "providencias", nome: "Providências finais", curto: "Providências",
    descricao: "Arquivar os documentos e encaminhar ao prestador de serviços.",
    checklist: [],
  },
  {
    id: "concluido", nome: "Finalizado", curto: "Finalizado",
    descricao: "Fluxo administrativo de elaboração e tramitação finalizado.",
    checklist: [],
  },
];

export const MODALIDADES = ["Nova contratação", "Renovação", "Aditamento"];

export const DOCUMENTOS = [
  "ETP – Simplificado",
  "ETP – Completo",
  "FD – Nova Contratação",
  "FD – Renovação e Aditamento",
];

export const DOCUMENTOS_FINAIS = ["Contrato", "Termo Aditivo", "Ordem de Compra"];

export const CATEGORIAS_ANEXO = [
  "ETP",
  "FD",
  "Orçamento",
  "ETP/FD assinado",
  "E-mail / parecer da Licitação",
  "Contrato",
  "Termo Aditivo",
  "Ordem de Compra",
  "Outro",
];

/** Quem assina cada documento no Autentique. */
export function assinantes(documento: string) {
  return documento.startsWith("ETP") ? "Doriellen e Aline" : "Doriellen e Jordani";
}

/** Sigla curta do documento para mostrar no cartão. */
export function siglaDocumento(d: string) {
  return ({
    "ETP – Simplificado": "ETP simpl.",
    "ETP – Completo": "ETP compl.",
    "FD – Nova Contratação": "FD nova",
    "FD – Renovação e Aditamento": "FD renov./adit.",
  } as Record<string, string>)[d] ?? d;
}

export function defEtapa(e: Etapa) {
  return ETAPAS.find((x) => x.id === e)!;
}

export function itensDaEtapa(etapa: Etapa, documentoFinal: string | null) {
  return defEtapa(etapa).checklist.filter((i) => !i.so || i.so === documentoFinal);
}

export function itensChecklist(p: Pick<Processo, "etapa" | "documento_final">) {
  return itensDaEtapa(p.etapa, p.documento_final);
}

export function estadoItem(p: Pick<Processo, "checklist">, chave: string): EstadoItem {
  const v = p.checklist?.[chave];
  if (v === true) return { status: "finalizado", data: null };
  if (v && typeof v === "object" && !Array.isArray(v)) return v;
  return { status: "pendente", data: null };
}

/** Progresso do checklist montado pela pessoa no processo. */
export function progressoChecklist(p: Processo) {
  const itens = extras(p);
  const feitos = itens.filter((i) => estadoItem(p, `extra.${i.id}`).status === "finalizado").length;
  return { feitos, total: itens.length };
}

export function proximaEtapa(e: Etapa): Etapa | null {
  // Depois dos ajustes, o processo volta para análise da Licitação.
  if (e === "ajustes") return "analise_licitacao";
  if (e === "analise_licitacao") return "assinaturas";
  const i = ETAPAS.findIndex((x) => x.id === e);
  return i >= 0 && i < ETAPAS.length - 1 ? ETAPAS[i + 1].id : null;
}

/** Dias sem mudar de etapa a partir dos quais o processo é considerado parado. */
export const DIAS_PARADO = 15;

export function nomeEtapa(e: Etapa) {
  return ETAPAS.find((x) => x.id === e)?.nome ?? e;
}

/** Etapas em que o processo está com a Licitação (não depende do setor). */
export const ETAPAS_COM_LICITACAO: Etapa[] = ["analise_licitacao", "aguardando_formalizacao"];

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
