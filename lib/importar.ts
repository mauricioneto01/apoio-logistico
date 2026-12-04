import { ETAPAS, MODALIDADES, DOCUMENTOS_FINAIS } from "./tipos";

export type Linha = (string | number | boolean | Date | null)[];

export interface CampoImport {
  chave: string;
  rotulo: string;
  /** Título da coluna no modelo padrão (reconhecimento exato). */
  modelo: string;
  /** Exemplo para a linha de amostra do modelo. */
  exemplo: string;
  obrigatorio?: boolean;
  /** Palavras (sem acento, minúsculas) que ajudam a reconhecer a coluna da planilha. */
  pistas: string[];
}

export const CAMPOS_PROCESSO: CampoImport[] = [
  { chave: "titulo", modelo: "Objeto", exemplo: "Manutenção dos elevadores da sede", rotulo: "Objeto da contratação", obrigatorio: true, pistas: ["objeto", "descricao", "titulo", "assunto", "contratacao"] },
  { chave: "numero", modelo: "Nº do processo", exemplo: "12/2026", rotulo: "Nº do processo", pistas: ["numero", "nº", "n do processo", "processo", "protocolo"] },
  { chave: "modalidade", modelo: "Modalidade", exemplo: "Renovação", rotulo: "Modalidade (Nova contratação, Renovação, Aditamento)", pistas: ["modalidade", "tipo"] },
  { chave: "etapa", modelo: "Etapa", exemplo: "Em elaboração", rotulo: "Etapa / situação atual", pistas: ["etapa", "situacao", "andamento", "fase"] },
  { chave: "fornecedor", modelo: "Fornecedor", exemplo: "Elevadores Sul Ltda", rotulo: "Fornecedor / prestador", pistas: ["fornecedor", "prestador", "empresa", "contratada"] },
  { chave: "valor", modelo: "Valor", exemplo: "12345,67", rotulo: "Valor (R$)", pistas: ["valor", "preco", "total"] },
  { chave: "documento_final", modelo: "Documento final", exemplo: "Termo Aditivo", rotulo: "Documento final (Contrato, Termo Aditivo, OC)", pistas: ["documento final", "documento"] },
  { chave: "analista_licitacao", modelo: "Analista da Licitação", exemplo: "Fernanda", rotulo: "Analista da Licitação", pistas: ["analista", "licitacao"] },
  { chave: "data_orcamento", modelo: "Data do orçamento", exemplo: "10/12/2026", rotulo: "Data do orçamento", pistas: ["data do orcamento", "orcamento"] },
  { chave: "data_envio_licitacao", modelo: "Envio à Licitação", exemplo: "15/12/2026", rotulo: "Envio à Licitação", pistas: ["envio", "enviado"] },
  { chave: "prazo_entrega", modelo: "Prazo de entrega", exemplo: "30/01/2027", rotulo: "Prazo de entrega", pistas: ["prazo", "entrega"] },
  { chave: "observacoes", modelo: "Observações", exemplo: "Exemplo: apague esta linha antes de importar", rotulo: "Observações", pistas: ["observacao", "observacoes", "obs", "anotacao"] },
  { chave: "responsavel", modelo: "Responsável", exemplo: "Carla", rotulo: "Responsável (nome da pessoa)", pistas: ["responsavel", "analista do apoio", "colaborador", "pessoa"] },
];

export const CAMPOS_CONTRATO: CampoImport[] = [
  { chave: "objeto", modelo: "Objeto", exemplo: "Serviço de limpeza e conservação", rotulo: "Objeto do contrato", obrigatorio: true, pistas: ["objeto", "descricao", "servico", "contrato"] },
  { chave: "data_fim", modelo: "Fim da vigência", exemplo: "31/12/2027", rotulo: "Fim da vigência", obrigatorio: true, pistas: ["fim", "vigencia", "vencimento", "termino", "validade"] },
  { chave: "numero", modelo: "Nº do contrato", exemplo: "05/2025", rotulo: "Nº do contrato", pistas: ["numero", "nº", "n do contrato"] },
  { chave: "fornecedor", modelo: "Fornecedor", exemplo: "Limpa Mais Ltda", rotulo: "Fornecedor", pistas: ["fornecedor", "empresa", "contratada", "prestador"] },
  { chave: "data_inicio", modelo: "Início da vigência", exemplo: "01/01/2026", rotulo: "Início da vigência", pistas: ["inicio", "assinatura"] },
  { chave: "valor", modelo: "Valor", exemplo: "180000,00", rotulo: "Valor (R$)", pistas: ["valor", "preco", "total"] },
  { chave: "observacoes", modelo: "Observações", exemplo: "Exemplo: apague esta linha antes de importar", rotulo: "Observações", pistas: ["observacao", "observacoes", "obs"] },
  { chave: "responsavel", modelo: "Responsável", exemplo: "Carla", rotulo: "Responsável (nome da pessoa)", pistas: ["responsavel", "colaborador", "pessoa"] },
];

export const semAcento = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Sugere, para cada campo, a coluna da planilha com o cabeçalho mais parecido (ou -1). */
export function sugerirMapeamento(cabecalhos: string[], campos: CampoImport[]) {
  const usadas = new Set<number>();
  const mapa: Record<string, number> = {};
  const heads = cabecalhos.map(semAcento);
  for (const c of campos) {
    let melhor = -1;
    let nota = 0;
    heads.forEach((h, i) => {
      if (usadas.has(i) || !h) return;
      if (h === semAcento(c.modelo)) { nota = 4; melhor = i; return; }
      for (const p of c.pistas) {
        if (nota >= 4) break;
        const pp = p.trim();
        const n = h === pp ? 3 : h.includes(pp) && pp.length > 2 ? 2 : 0;
        if (n > nota) { nota = n; melhor = i; }
      }
    });
    mapa[c.chave] = melhor;
    if (melhor >= 0) usadas.add(melhor);
  }
  return mapa;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function lerData(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === "number") {
    // número de série do Excel
    const d = new Date(Math.round((v - 25569) * 86400000));
    return isNaN(d.getTime()) ? null : `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
  if (m) {
    const ano = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const mes = Number(m[2]), dia = Number(m[1]);
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
    return `${ano}-${pad(mes)}-${pad(dia)}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function lerValor(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  let s = String(v).replace(/[^\d,.\-]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return isNaN(n) ? null : n;
}

export function lerTexto(v: unknown): string | null {
  if (v == null) return null;
  const s = v instanceof Date ? "" : String(v).trim();
  return s || null;
}

function escolher(valor: string | null, opcoes: string[], padrao: string | null) {
  if (!valor) return padrao;
  const n = semAcento(valor);
  return opcoes.find((o) => semAcento(o) === n) ?? opcoes.find((o) => n.includes(semAcento(o)) || semAcento(o).includes(n)) ?? padrao;
}

export function lerModalidade(v: unknown, lista: string[] = MODALIDADES) {
  const t = lerTexto(v);
  const exata = t ? lista.find((o) => semAcento(o) === semAcento(t)) : null;
  if (exata) return exata;
  if (t && /aditiv|aditam/i.test(t)) return "Aditamento";
  if (t && /renov|prorrog/i.test(t)) return "Renovação";
  return escolher(t, lista, "Nova contratação")!;
}

export function lerEtapa(v: unknown) {
  const t = lerTexto(v);
  if (!t) return "elaboracao";
  const n = semAcento(t);
  if (/conclu|finaliz|arquiv/.test(n)) return "concluido";
  if (/providenc/.test(n)) return "providencias";
  if (/formaliz|aguard|contrato/.test(n)) return "aguardando_formalizacao";
  if (/assinatura|autentique/.test(n)) return "assinaturas";
  if (/ajuste/.test(n)) return "ajustes";
  if (/licitac|analise|enviad/.test(n)) return "analise_licitacao";
  const porNome = ETAPAS.find((e) => semAcento(e.nome) === n || semAcento(e.curto) === n);
  return porNome?.id ?? "elaboracao";
}

export function lerDocumentoFinal(v: unknown, lista: string[] = DOCUMENTOS_FINAIS) {
  const t = lerTexto(v);
  if (!t) return null;
  const exata = lista.find((o) => semAcento(o) === semAcento(t));
  if (exata) return exata;
  if (/aditiv/i.test(t)) return "Termo Aditivo";
  if (/\boc\b|ordem/i.test(t)) return "Ordem de Compra";
  return escolher(t, lista, null);
}

/** Texto do modelo de planilha (CSV com ; e acentos, que o Excel brasileiro abre direto). */
export function modeloCsv(campos: CampoImport[]) {
  const aspas = (x: string) => (/[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
  return "﻿" + [campos.map((c) => c.modelo), campos.map((c) => c.exemplo)].map((l) => l.map(aspas).join(";")).join("\r\n") + "\r\n";
}

/** Procura a pessoa pelo nome (aceita só o primeiro nome). */
export function acharPessoa(nome: string | null, equipe: { id: string; nome: string }[]) {
  if (!nome) return null;
  const n = semAcento(nome);
  return equipe.find((p) => semAcento(p.nome) === n)
    ?? equipe.find((p) => semAcento(p.nome).split(" ")[0] === n.split(" ")[0])
    ?? null;
}

/** Lê um CSV (separador ; , ou tab) respeitando aspas. */
export function lerCsv(texto: string): Linha[] {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = [";", "\t", ","].map((s) => [s, primeira.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const linhas: Linha[] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      linhas.push(linha); linha = [];
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((x) => String(x).trim() !== ""));
}

export async function lerArquivo(arq: File): Promise<Linha[]> {
  const nome = arq.name.toLowerCase();
  if (nome.endsWith(".csv") || nome.endsWith(".txt") || nome.endsWith(".tsv")) {
    const buf = await arq.arrayBuffer();
    let texto = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    if (texto.includes("�")) texto = new TextDecoder("windows-1252").decode(buf);
    return lerCsv(texto);
  }
  if (nome.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const dados = (await readSheet(arq)) as unknown as Linha[];
    return dados.filter((l) => l.some((x) => x != null && String(x).trim() !== ""));
  }
  throw new Error("Formato não suportado. Salve a planilha como Excel (.xlsx) ou CSV.");
}
