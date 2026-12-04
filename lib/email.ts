import { formatarData, formatarValor, type Anexo, type Orcamento, type Processo } from "./tipos";

export type Config = Record<string, string>;

export interface Email {
  para: string[];
  cc: string[];
  assunto: string;
  corpo: string;
}

function cabecalho(p: Processo) {
  return `${p.numero ? `Processo ${p.numero} – ` : ""}${p.titulo}`;
}

function blocoOrcamentos(orc: Orcamento[]) {
  if (!orc.length) return "";
  const linhas = orc.map((o) => `- ${o.fornecedor}: ${formatarValor(o.valor)}${o.data_validade ? ` (válido até ${formatarData(o.data_validade)})` : ""}`);
  const menor = Math.min(...orc.map((o) => Number(o.valor)));
  return `\nOrçamentos:\n${linhas.join("\n")}\nMenor valor: ${formatarValor(menor)}\n`;
}

function blocoAnexos(anexos: Anexo[]) {
  if (!anexos.length) return "";
  return `\nSeguem anexos:\n${anexos.map((a) => `- ${a.nome_arquivo}`).join("\n")}\n`;
}

const limpar = (l: (string | undefined)[]) => l.map((x) => (x ?? "").trim()).filter(Boolean);

/** E-mail de envio (ou reenvio após ajustes) à Licitação, com Doriellen e Aline em cópia. */
export function emailParaLicitacao(p: Processo, orc: Orcamento[], anexos: Anexo[], cfg: Config, remetente: string): Email {
  const reenvio = p.etapa === "ajustes" || p.rodadas_ajuste > 0;
  return {
    para: limpar([cfg.email_licitacao]),
    cc: limpar([cfg.email_doriellen, cfg.email_aline]),
    assunto: `${cabecalho(p)} – ${(p.documentos ?? []).join(" / ") || "documentos"} para análise${reenvio ? " (reenvio após ajustes)" : ""}`,
    corpo:
`Prezados,

${reenvio ? "Reencaminho, com os ajustes solicitados, os documentos" : "Encaminho para análise os documentos"} do processo abaixo.

Objeto: ${p.titulo}
${p.numero ? `Nº do processo: ${p.numero}\n` : ""}Modalidade: ${p.modalidade}
Documentos: ${(p.documentos ?? []).join(", ") || "—"}
${p.fornecedor ? `Fornecedor: ${p.fornecedor}\n` : ""}${blocoOrcamentos(orc)}${blocoAnexos(anexos)}
Fico à disposição.

Atenciosamente,
${remetente}
Apoio Logístico`,
  };
}

/** Devolução dos documentos assinados ao mesmo analista da Licitação, com Doriellen em cópia. */
export function emailDevolucaoAssinados(p: Processo, orc: Orcamento[], anexos: Anexo[], cfg: Config, remetente: string): Email {
  return {
    para: limpar([p.email_analista_licitacao || cfg.email_licitacao]),
    cc: limpar([cfg.email_doriellen]),
    assunto: `${cabecalho(p)} – documentos assinados`,
    corpo:
`Prezado(a)${p.analista_licitacao ? ` ${p.analista_licitacao}` : ""},

Conforme solicitado, seguem os documentos devidamente assinados do processo abaixo, juntamente com os orçamentos atualizados e demais documentos pertinentes.

Objeto: ${p.titulo}
${p.numero ? `Nº do processo: ${p.numero}\n` : ""}Documentos assinados: ${(p.documentos ?? []).join(", ") || "—"}
${blocoOrcamentos(orc)}${blocoAnexos(anexos)}
Fico no aguardo do ${p.documento_final ? p.documento_final.toLowerCase() : "documento final"} assinado para dar continuidade às providências.

Atenciosamente,
${remetente}
Apoio Logístico`,
  };
}

export function linkMailto(e: Email) {
  const q = [
    e.cc.length ? `cc=${encodeURIComponent(e.cc.join(","))}` : "",
    `subject=${encodeURIComponent(e.assunto)}`,
    `body=${encodeURIComponent(e.corpo)}`,
  ].filter(Boolean).join("&");
  return `mailto:${e.para.map(encodeURIComponent).join(",")}?${q}`;
}

export function textoCompleto(e: Email) {
  return `Para: ${e.para.join(", ") || "(preencher)"}\nCc: ${e.cc.join(", ")}\nAssunto: ${e.assunto}\n\n${e.corpo}`;
}
