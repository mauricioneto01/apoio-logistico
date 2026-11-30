"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import {
  DIAS_PARADO, ETAPAS, TIPOS, diasDesde, estaParado, formatarData, formatarValor, nomeEtapa,
  type Perfil, type Processo,
} from "@/lib/tipos";

type CampoData = "data_orcamento" | "data_envio_licitacao" | "data_retorno_licitacao" | "criado_em";

export default function Painel() {
  const { perfil, carregando, ehGestora } = useSessao();
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);

  const [fPessoa, setFPessoa] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fTipo, setFTipo] = useState("");
  const [fCampoData, setFCampoData] = useState<CampoData>("data_orcamento");
  const [fDe, setFDe] = useState("");
  const [fAte, setFAte] = useState("");

  useEffect(() => {
    if (!perfil) return;
    (async () => {
      const [pr, eq] = await Promise.all([
        supabase().from("processos").select("*").order("etapa_alterada_em"),
        supabase().from("perfis").select("*").order("nome"),
      ]);
      setProcessos((pr.data ?? []) as Processo[]);
      setEquipe((eq.data ?? []) as Perfil[]);
    })();
  }, [perfil]);

  const nome = (id: string) => equipe.find((p) => p.id === id)?.nome ?? "—";

  const filtrados = useMemo(() => processos.filter((p) => {
    const d = (p[fCampoData] as string | null)?.slice(0, 10) ?? null;
    return (!fPessoa || p.responsavel_id === fPessoa) &&
      (!fStatus || p.status === fStatus) &&
      (!fTipo || p.tipo === fTipo) &&
      (!fDe || (d !== null && d >= fDe)) &&
      (!fAte || (d !== null && d <= fAte));
  }), [processos, fPessoa, fStatus, fTipo, fCampoData, fDe, fAte]);

  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;
  if (!ehGestora) return <><Topo perfil={perfil} /><main><p>Esta página é só para a gestora do setor.</p><Link href="/">Voltar</Link></main></>;

  const abertos = filtrados.filter((p) => p.etapa !== "concluido");
  const parados = abertos.filter(estaParado).sort((a, b) => a.etapa_alterada_em.localeCompare(b.etapa_alterada_em));
  const naLicitacao = filtrados.filter((p) => p.etapa === "enviado_licitacao");
  const pessoas = equipe.filter((p) => !fPessoa || p.id === fPessoa);

  function exportarCsv() {
    const cab = ["Nº", "Descrição", "Tipo", "Responsável", "Etapa", "Status", "Data orçamento", "Envio licitação", "Retorno licitação", "Revisão", "Valor", "Dias na etapa"];
    const linhas = filtrados.map((p) => [
      p.numero ?? "", p.titulo, p.tipo, nome(p.responsavel_id), nomeEtapa(p.etapa), p.status,
      formatarData(p.data_orcamento), formatarData(p.data_envio_licitacao), formatarData(p.data_retorno_licitacao),
      p.resultado_revisao ?? "", p.valor ?? "", diasDesde(p.etapa_alterada_em),
    ]);
    const csv = [cab, ...linhas].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `processos-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Painel da gestora</h1>
          <span className="espaco" />
          <button onClick={exportarCsv}>Exportar planilha (CSV)</button>
        </div>

        <div className="filtros">
          <div>
            <label>Pessoa</label>
            <select value={fPessoa} onChange={(e) => setFPessoa(e.target.value)}>
              <option value="">Todas</option>
              {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </div>
          <div>
            <label>Status</label>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
              <option value="">Todos</option>
              <option value="pendente">Pendente</option>
              <option value="resolvido">Resolvido</option>
            </select>
          </div>
          <div>
            <label>Tipo</label>
            <select value={fTipo} onChange={(e) => setFTipo(e.target.value)}>
              <option value="">Todos</option>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label>Filtrar período por</label>
            <select value={fCampoData} onChange={(e) => setFCampoData(e.target.value as CampoData)}>
              <option value="data_orcamento">Data do orçamento</option>
              <option value="data_envio_licitacao">Envio à licitação</option>
              <option value="data_retorno_licitacao">Retorno da licitação</option>
              <option value="criado_em">Data de criação</option>
            </select>
          </div>
          <div><label>De</label><input type="date" value={fDe} onChange={(e) => setFDe(e.target.value)} /></div>
          <div><label>Até</label><input type="date" value={fAte} onChange={(e) => setFAte(e.target.value)} /></div>
        </div>

        <div className="painel-cartoes">
          <div className="indicador"><div className="numero">{abertos.length}</div><div className="rotulo">Em andamento</div></div>
          <div className="indicador"><div className="numero">{filtrados.filter((p) => p.status === "pendente").length}</div><div className="rotulo">Pendentes</div></div>
          <div className="indicador"><div className="numero">{naLicitacao.length}</div><div className="rotulo">Aguardando a licitação</div></div>
          <div className={`indicador ${parados.length ? "alerta" : ""}`}><div className="numero">{parados.length}</div><div className="rotulo">Parados há {DIAS_PARADO}+ dias</div></div>
          <div className="indicador"><div className="numero">{filtrados.filter((p) => p.etapa === "concluido").length}</div><div className="rotulo">Concluídos</div></div>
        </div>

        <section className="caixa">
          <h2>Andamento por pessoa</h2>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr><th>Pessoa</th>{ETAPAS.map((e) => <th key={e.id}>{e.nome}</th>)}<th>Pendentes</th><th>Parados</th></tr>
              </thead>
              <tbody>
                {pessoas.map((pes) => {
                  const dela = filtrados.filter((p) => p.responsavel_id === pes.id);
                  return (
                    <tr key={pes.id}>
                      <td>{pes.nome}</td>
                      {ETAPAS.map((e) => <td key={e.id}>{dela.filter((p) => p.etapa === e.id).length}</td>)}
                      <td>{dela.filter((p) => p.status === "pendente").length}</td>
                      <td>{dela.filter(estaParado).length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="caixa">
          <h2>Processos parados (sem mudar de etapa há {DIAS_PARADO} dias ou mais)</h2>
          {parados.length === 0 ? <p className="suave">Nenhum processo parado. 👍</p> : (
            <div className="tabela-rolagem">
              <table>
                <thead><tr><th>Processo</th><th>Responsável</th><th>Etapa</th><th>Parado há</th><th>Envio licitação</th></tr></thead>
                <tbody>
                  {parados.map((p) => (
                    <tr key={p.id} className="parado">
                      <td><Link href={`/processos/${p.id}`}>{p.numero ? `${p.numero} · ` : ""}{p.titulo}</Link></td>
                      <td>{nome(p.responsavel_id)}</td>
                      <td>{nomeEtapa(p.etapa)}</td>
                      <td>{diasDesde(p.etapa_alterada_em)} dias</td>
                      <td>{formatarData(p.data_envio_licitacao)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="caixa">
          <h2>Todos os processos ({filtrados.length})</h2>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr><th>Processo</th><th>Tipo</th><th>Responsável</th><th>Etapa</th><th>Status</th><th>Orçamento</th><th>Envio</th><th>Retorno</th><th>Revisão</th><th>Valor</th></tr>
              </thead>
              <tbody>
                {filtrados.map((p) => (
                  <tr key={p.id} className={estaParado(p) ? "parado" : ""}>
                    <td><Link href={`/processos/${p.id}`}>{p.numero ? `${p.numero} · ` : ""}{p.titulo}</Link></td>
                    <td>{p.tipo}</td>
                    <td>{nome(p.responsavel_id)}</td>
                    <td>{nomeEtapa(p.etapa)}</td>
                    <td><span className={`etiqueta ${p.status}`}>{p.status}</span></td>
                    <td>{formatarData(p.data_orcamento)}</td>
                    <td>{formatarData(p.data_envio_licitacao)}</td>
                    <td>{formatarData(p.data_retorno_licitacao)}</td>
                    <td>{p.resultado_revisao ?? "—"}</td>
                    <td>{formatarValor(p.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
