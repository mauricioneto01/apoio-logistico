"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import { DOCUMENTOS, formatarData, formatarValor, nomeEtapa, type Etapa, type Perfil } from "@/lib/tipos";
import {
  CAMPOS_CONTRATO, CAMPOS_PROCESSO, acharPessoa, lerArquivo, lerData, lerDocumentoFinal, lerEtapa,
  lerModalidade, lerTexto, lerValor, modeloCsv, sugerirMapeamento, type CampoImport, type Linha,
} from "@/lib/importar";
import { notificar } from "@/lib/notificar";
import { useListas } from "@/lib/useListas";

type Tipo = "processos" | "contratos";

export default function Importar() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [tipo, setTipo] = useState<Tipo>("processos");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arquivo, setArquivo] = useState("");
  const [mapa, setMapa] = useState<Record<string, number>>({});
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [responsavel, setResponsavel] = useState("");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [importando, setImportando] = useState(false);
  const listas = useListas();

  function baixarModelo() {
    const blob = new Blob([modeloCsv(campos)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = tipo === "processos" ? "modelo-importacao-processos.csv" : "modelo-importacao-contratos.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const campos: CampoImport[] = tipo === "processos" ? CAMPOS_PROCESSO : CAMPOS_CONTRATO;
  const cabecalhos = useMemo(() => (linhas[0] ?? []).map((c, i) => (lerTexto(c) ?? `Coluna ${i + 1}`)), [linhas]);
  const dados = useMemo(() => linhas.slice(1), [linhas]);

  useEffect(() => {
    if (!perfil) return;
    setResponsavel(perfil.id);
    supabase().from("perfis").select("*").eq("ativo", true).order("nome").then(({ data }) => setEquipe((data ?? []) as Perfil[]));
  }, [perfil]);

  useEffect(() => { if (linhas.length) setMapa(sugerirMapeamento(cabecalhos, campos)); }, [cabecalhos, campos, linhas.length]);

  async function escolherArquivo(arq: File | undefined) {
    setErro(""); setMsg(""); setLinhas([]);
    if (!arq) return;
    try {
      const l = await lerArquivo(arq);
      if (l.length < 2) return setErro("A planilha precisa ter uma linha de títulos e pelo menos uma linha de dados.");
      setArquivo(arq.name);
      setLinhas(l);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    }
  }

  const celula = (l: Linha, chave: string) => {
    const i = mapa[chave];
    return i >= 0 && i != null ? l[i] : null;
  };

  /** Converte uma linha da planilha no registro do banco (ou explica por que não dá). */
  function converter(l: Linha): { registro?: Record<string, unknown>; motivo?: string } {
    const dono = (ehGestora ? acharPessoa(lerTexto(celula(l, "responsavel")), equipe)?.id : null) ?? (ehGestora ? responsavel : perfil!.id);
    if (tipo === "processos") {
      const titulo = lerTexto(celula(l, "titulo"));
      if (!titulo) return { motivo: "sem objeto" };
      const modalidade = lerModalidade(celula(l, "modalidade"), listas.modalidades);
      return {
        registro: {
          titulo,
          numero: lerTexto(celula(l, "numero")),
          modalidade,
          documentos: modalidade === "Nova contratação" ? [DOCUMENTOS[0], DOCUMENTOS[2]] : [DOCUMENTOS[3]],
          documento_final: lerDocumentoFinal(celula(l, "documento_final"), listas.documentosFinais) ?? (modalidade === "Aditamento" ? "Termo Aditivo" : null),
          etapa: lerEtapa(celula(l, "etapa")),
          fornecedor: lerTexto(celula(l, "fornecedor")),
          valor: lerValor(celula(l, "valor")),
          analista_licitacao: lerTexto(celula(l, "analista_licitacao")),
          data_orcamento: lerData(celula(l, "data_orcamento")),
          data_envio_licitacao: lerData(celula(l, "data_envio_licitacao")),
          prazo_entrega: lerData(celula(l, "prazo_entrega")),
          observacoes: lerTexto(celula(l, "observacoes")),
          responsavel_id: dono,
        },
      };
    }
    const objeto = lerTexto(celula(l, "objeto"));
    if (!objeto) return { motivo: "sem objeto" };
    const fim = lerData(celula(l, "data_fim"));
    if (!fim) return { motivo: "fim da vigência ausente ou em formato que não entendi" };
    return {
      registro: {
        objeto,
        numero: lerTexto(celula(l, "numero")),
        fornecedor: lerTexto(celula(l, "fornecedor")),
        data_inicio: lerData(celula(l, "data_inicio")),
        data_fim: fim,
        valor: lerValor(celula(l, "valor")),
        observacoes: lerTexto(celula(l, "observacoes")),
        responsavel_id: dono,
      },
    };
  }

  const convertidas = useMemo(
    () => (perfil ? dados.map(converter) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dados, mapa, tipo, responsavel, equipe, perfil, ehGestora, listas.modalidades, listas.documentosFinais]
  );
  const validas = convertidas.filter((c) => c.registro);
  const descartadas = convertidas.map((c, i) => ({ ...c, linha: i + 2 })).filter((c) => !c.registro);
  const faltando = campos.filter((c) => c.obrigatorio && (mapa[c.chave] ?? -1) < 0);

  async function importar() {
    setErro(""); setMsg(""); setImportando(true);
    const tabela = tipo === "processos" ? "processos" : "contratos";
    const registros = validas.map((v) => v.registro!);
    let ok = 0;
    for (let i = 0; i < registros.length; i += 50) {
      const lote = registros.slice(i, i + 50);
      const { error } = await supabase().from(tabela).insert(lote);
      if (error) {
        setImportando(false);
        setErro(`Importei ${ok} de ${registros.length}. Parou no lote que começa na linha ${i + 2}: ${error.message}`);
        return;
      }
      ok += lote.length;
    }
    setImportando(false);
    setMsg(`${ok} ${tipo === "processos" ? "processo(s)" : "contrato(s)"} importado(s).`);
    setLinhas([]); setArquivo("");
    if (tipo === "processos" && !ehGestora) notificar({ titulo: `${ok} processo(s) importado(s) da planilha`, acao: "Importação de planilha" });
  }

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;

  const previa = validas.slice(0, 5).map((v) => v.registro!);

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <h1>Importar planilha</h1>
        <div className="aviso">
          Funciona com arquivos <b>.xlsx</b> (Excel) ou <b>.csv</b>. A primeira linha precisa ter os títulos das colunas.
          Você confere como cada coluna foi entendida antes de importar, e nada é gravado até clicar em <b>Importar</b>.
          {ehGestora ? " Os itens vão para a pessoa da coluna “Responsável” (ou para quem você escolher abaixo)." : " Os itens ficam como seus."}
        </div>

        <section className="caixa">
          <h2>Modelo padrão</h2>
          <p className="suave" style={{ marginTop: -6 }}>
            Baixe o modelo, preencha uma linha por {tipo === "processos" ? "processo" : "contrato"} (apague a linha de exemplo) e envie de volta.
            Não troque os títulos das colunas e escreva as datas como dia/mês/ano (15/01/2027). Com o modelo, o sistema reconhece tudo sozinho.
          </p>
          <button type="button" onClick={baixarModelo}>⬇ Baixar modelo de {tipo === "processos" ? "processos" : "contratos"} (.csv, abre no Excel)</button>
        </section>

        <section className="caixa">
          <div className="filtros" style={{ marginBottom: 0 }}>
            <div>
              <label>O que vou importar</label>
              <select value={tipo} onChange={(e) => { setTipo(e.target.value as Tipo); setLinhas([]); setArquivo(""); setMsg(""); }}>
                <option value="processos">Processos</option>
                <option value="contratos">Contratos (vigências)</option>
              </select>
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <label>Arquivo</label>
              <input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={(e) => escolherArquivo(e.target.files?.[0])} />
            </div>
            {ehGestora && (
              <div>
                <label>Responsável quando não informado</label>
                <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
                  {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
            )}
          </div>
          {msg && <div className="aviso" style={{ marginTop: 12 }}>{msg} <Link href={tipo === "processos" ? "/" : "/contratos"}>Ver {tipo === "processos" ? "o quadro" : "os contratos"}</Link></div>}
          {erro && <div className="erro">{erro}</div>}
        </section>

        {linhas.length > 0 && (
          <>
            <section className="caixa">
              <h2>1. Confira as colunas ({arquivo}, {dados.length} linha(s))</h2>
              <p className="suave" style={{ marginTop: -6 }}>Já tentei adivinhar. Corrija o que estiver errado e deixe “Não importar” no que não existe na sua planilha.</p>
              <div className="grade-form">
                {campos.map((c) => (
                  <div key={c.chave}>
                    <label>{c.rotulo}{c.obrigatorio ? " *" : ""}</label>
                    <select value={mapa[c.chave] ?? -1} onChange={(e) => setMapa({ ...mapa, [c.chave]: Number(e.target.value) })}>
                      <option value={-1}>Não importar</option>
                      {cabecalhos.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              {faltando.length > 0 && <div className="erro">Falta indicar: {faltando.map((c) => c.rotulo).join(", ")}.</div>}
            </section>

            <section className="caixa">
              <h2>2. Prévia ({validas.length} pronta(s){descartadas.length ? `, ${descartadas.length} ignorada(s)` : ""})</h2>
              <div className="tabela-rolagem">
                <table>
                  <thead>
                    <tr>
                      {tipo === "processos"
                        ? <><th>Objeto</th><th>Nº</th><th>Modalidade</th><th>Etapa</th><th>Fornecedor</th><th>Valor</th><th>Responsável</th></>
                        : <><th>Objeto</th><th>Nº</th><th>Fornecedor</th><th>Início</th><th>Fim</th><th>Valor</th><th>Responsável</th></>}
                    </tr>
                  </thead>
                  <tbody>
                    {previa.map((r, i) => (
                      <tr key={i}>
                        {tipo === "processos" ? <>
                          <td>{String(r.titulo)}</td><td>{String(r.numero ?? "—")}</td><td>{String(r.modalidade)}</td>
                          <td>{nomeEtapa(r.etapa as Etapa)}</td><td>{String(r.fornecedor ?? "—")}</td>
                          <td>{formatarValor(r.valor as number | null)}</td>
                          <td>{equipe.find((p) => p.id === r.responsavel_id)?.nome ?? "—"}</td>
                        </> : <>
                          <td>{String(r.objeto)}</td><td>{String(r.numero ?? "—")}</td><td>{String(r.fornecedor ?? "—")}</td>
                          <td>{formatarData(r.data_inicio as string | null)}</td><td>{formatarData(r.data_fim as string)}</td>
                          <td>{formatarValor(r.valor as number | null)}</td>
                          <td>{equipe.find((p) => p.id === r.responsavel_id)?.nome ?? "—"}</td>
                        </>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {validas.length > 5 && <p className="suave">Mostrando as 5 primeiras de {validas.length}.</p>}
              {descartadas.length > 0 && (
                <div className="aviso">
                  Linhas ignoradas: {descartadas.slice(0, 8).map((d) => `linha ${d.linha} (${d.motivo})`).join("; ")}{descartadas.length > 8 ? "…" : ""}
                </div>
              )}
              <div className="linha" style={{ marginTop: 12 }}>
                <span className="espaco" />
                <button className="primario" disabled={importando || faltando.length > 0 || validas.length === 0} onClick={importar}>
                  {importando ? "Importando..." : `Importar ${validas.length} ${tipo === "processos" ? "processo(s)" : "contrato(s)"}`}
                </button>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}
