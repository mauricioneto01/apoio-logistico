"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useListas } from "@/lib/useListas";
import { useSessao } from "@/lib/useSessao";
import {
  DIAS_PARADO, ETAPAS, diasDesde, progressoChecklist, siglaDocumento, estaParado, formatarData, formatarValor, nomeEtapa,
  situacaoContrato, type Contrato, type Perfil, type Processo,
} from "@/lib/tipos";

type CampoData = "data_orcamento" | "data_envio_licitacao" | "data_aprovacao_licitacao" | "data_devolucao_assinados" | "data_recebimento_final" | "data_conclusao" | "criado_em";

export default function Painel() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const listas = useListas();

  const [fPessoa, setFPessoa] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fTipo, setFTipo] = useState("");
  const [fCampoData, setFCampoData] = useState<CampoData>("data_orcamento");
  const [fDe, setFDe] = useState("");
  const [fAte, setFAte] = useState("");

  useEffect(() => {
    if (!perfil) return;
    (async () => {
      const [pr, eq, ct] = await Promise.all([
        supabase().from("processos").select("*").order("etapa_alterada_em"),
        supabase().from("perfis").select("*").order("nome"),
        supabase().from("contratos").select("*").order("data_fim"),
      ]);
      setContratos((ct.data ?? []) as Contrato[]);
      setProcessos((pr.data ?? []) as Processo[]);
      setEquipe((eq.data ?? []) as Perfil[]);
    })();
  }, [perfil]);

  const nome = (id: string) => equipe.find((p) => p.id === id)?.nome ?? "—";

  const filtrados = useMemo(() => processos.filter((p) => {
    const d = (p[fCampoData] as string | null)?.slice(0, 10) ?? null;
    return (!fPessoa || p.responsavel_id === fPessoa) &&
      (!fStatus || p.status === fStatus) &&
      (!fTipo || p.modalidade === fTipo) &&
      (!fDe || (d !== null && d >= fDe)) &&
      (!fAte || (d !== null && d <= fAte));
  }), [processos, fPessoa, fStatus, fTipo, fCampoData, fDe, fAte]);

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;
  if (!ehGestora) return <><Topo perfil={perfil} /><main><p>Esta página é só para o gestor do setor.</p><Link href="/">Voltar</Link></main></>;

  const abertos = filtrados.filter((p) => p.etapa !== "concluido");
  const parados = abertos.filter(estaParado).sort((a, b) => a.etapa_alterada_em.localeCompare(b.etapa_alterada_em));
  const conta = (e: string) => filtrados.filter((p) => p.etapa === e).length;
  const pessoas = equipe.filter((p) => (!fPessoa || p.id === fPessoa) &&
    (p.papel === "colaborador" || processos.some((x) => x.responsavel_id === p.id)));
  const entregas = abertos.filter((p) => p.prazo_entrega).sort((a, b) => a.prazo_entrega!.localeCompare(b.prazo_entrega!));

  function exportarCsv() {
    const cab = ["Nº", "Objeto", "Modalidade", "Documentos", "Documento final", "Responsável", "Etapa", "Status", "Fornecedor", "Analista Licitação", "Rodadas de ajuste", "Data orçamento", "Envio Licitação", "Aprovação Licitação", "Devolução assinados", "Recebimento final", "Envio prestador", "Prazo entrega", "Conclusão", "Orçamento", "Valor", "Dias na etapa"];
    const linhas = filtrados.map((p) => [
      p.numero ?? "", p.titulo, p.modalidade, (p.documentos ?? []).join(", "), p.documento_final ?? "", nome(p.responsavel_id),
      nomeEtapa(p.etapa), p.status, p.fornecedor ?? "", p.analista_licitacao ?? "", p.rodadas_ajuste,
      ...[p.data_orcamento, p.data_envio_licitacao, p.data_aprovacao_licitacao, p.data_devolucao_assinados,
        p.data_recebimento_final, p.data_envio_prestador, p.prazo_entrega, p.data_conclusao].map(formatarData),
      p.resultado_revisao ?? "", p.valor ?? "", diasDesde(p.etapa_alterada_em),
    ]);
    const csv = [cab, ...linhas].map((l) => l.map((c) => { const t = String(c); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; }).join(";")).join("\n");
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
          <h1 style={{ margin: 0 }}>Painel do gestor</h1>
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
            <label>Modalidade</label>
            <select value={fTipo} onChange={(e) => setFTipo(e.target.value)}>
              <option value="">Todas</option>
              {listas.modalidades.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label>Filtrar período por</label>
            <select value={fCampoData} onChange={(e) => setFCampoData(e.target.value as CampoData)}>
              <option value="data_orcamento">Data do orçamento</option>
              <option value="data_envio_licitacao">Envio à Licitação</option>
              <option value="data_aprovacao_licitacao">Aprovação da Licitação</option>
              <option value="data_devolucao_assinados">Devolução dos assinados</option>
              <option value="data_recebimento_final">Recebimento contrato/aditivo/OC</option>
              <option value="data_conclusao">Finalização</option>
              <option value="criado_em">Data de criação</option>
            </select>
          </div>
          <div><label>De</label><input type="date" value={fDe} onChange={(e) => setFDe(e.target.value)} /></div>
          <div><label>Até</label><input type="date" value={fAte} onChange={(e) => setFAte(e.target.value)} /></div>
        </div>

        <div className="painel-cartoes">
          <div className="indicador"><div className="numero">{abertos.length}</div><div className="rotulo">Em andamento</div></div>
          <div className="indicador"><div className="numero">{conta("analise_licitacao")}</div><div className="rotulo">Em análise na Licitação</div></div>
          <div className="indicador"><div className="numero">{conta("ajustes")}</div><div className="rotulo">Com ajustes a fazer</div></div>
          <div className="indicador"><div className="numero">{conta("assinaturas")}</div><div className="rotulo">Coletando assinaturas</div></div>
          <div className="indicador"><div className="numero">{conta("aguardando_formalizacao")}</div><div className="rotulo">Aguardando contrato/aditivo/OC</div></div>
          <div className={`indicador ${parados.length ? "alerta" : ""}`}><div className="numero">{parados.length}</div><div className="rotulo">Parados há {DIAS_PARADO}+ dias</div></div>
          <div className="indicador"><div className="numero">{filtrados.filter((p) => p.etapa === "concluido").length}</div><div className="rotulo">Finalizados</div></div>
        </div>

        <section className="caixa">
          <h2>Andamento por pessoa</h2>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr><th>Pessoa</th>{ETAPAS.map((e) => <th key={e.id}>{e.curto}</th>)}<th>Pendentes</th><th>Parados</th></tr>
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
                <thead><tr><th>Processo</th><th>Responsável</th><th>Etapa</th><th>Parado há</th><th>Checklist</th><th>Analista Licitação</th></tr></thead>
                <tbody>
                  {parados.map((p) => (
                    <tr key={p.id} className="parado">
                      <td><Link href={`/processos/${p.id}`}>{p.numero ? `${p.numero} · ` : ""}{p.titulo}</Link></td>
                      <td>{nome(p.responsavel_id)}</td>
                      <td>{nomeEtapa(p.etapa)}</td>
                      <td>{diasDesde(p.etapa_alterada_em)} dias</td>
                      <td>{(() => { const g = progressoChecklist(p); return g.total ? `${g.feitos}/${g.total}` : "—"; })()}</td>
                      <td>{p.analista_licitacao ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="caixa">
          <h2>Contratos vencendo nos próximos 90 dias</h2>
          {(() => {
            const lista = contratos.filter((c) => situacaoContrato(c).nivel > 0);
            if (!lista.length) return <p className="suave">Nenhum contrato vencendo nos próximos 90 dias. <Link href="/contratos">Ver contratos</Link></p>;
            return (
              <div className="tabela-rolagem">
                <table>
                  <thead><tr><th>Contrato</th><th>Fornecedor</th><th>Responsável</th><th>Fim da vigência</th><th>Situação</th><th>Renovação</th></tr></thead>
                  <tbody>
                    {lista.map((c) => {
                      const sit = situacaoContrato(c);
                      return (
                        <tr key={c.id} className={sit.classe}>
                          <td><Link href="/contratos">{c.numero ? `${c.numero} · ` : ""}{c.objeto}</Link></td>
                          <td>{c.fornecedor ?? "—"}</td>
                          <td>{nome(c.responsavel_id)}</td>
                          <td>{formatarData(c.data_fim)}</td>
                          <td><span className={`sit ${sit.classe}`}>{sit.texto}</span></td>
                          <td>{c.processo_renovacao_id ? <Link href={`/processos/${c.processo_renovacao_id}`}>Em andamento</Link> : <span className="suave">Não iniciada</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>

        {entregas.length > 0 && (
          <section className="caixa">
            <h2>Prazos de entrega / prestação em aberto</h2>
            <div className="tabela-rolagem">
              <table>
                <thead><tr><th>Processo</th><th>Fornecedor</th><th>Documento final</th><th>Enviado ao prestador</th><th>Prazo</th></tr></thead>
                <tbody>
                  {entregas.map((p) => (
                    <tr key={p.id} className={p.prazo_entrega! < new Date().toISOString().slice(0, 10) ? "parado" : ""}>
                      <td><Link href={`/processos/${p.id}`}>{p.numero ? `${p.numero} · ` : ""}{p.titulo}</Link></td>
                      <td>{p.fornecedor ?? "—"}</td>
                      <td>{p.documento_final ?? "—"}</td>
                      <td>{formatarData(p.data_envio_prestador)}</td>
                      <td>{formatarData(p.prazo_entrega)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="caixa">
          <h2>Todos os processos ({filtrados.length})</h2>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr><th>Processo</th><th>Modalidade</th><th>Documentos</th><th>Responsável</th><th>Etapa</th><th>Ajustes</th><th>Envio Licitação</th><th>Aprovação</th><th>Devolução assinados</th><th>Recebido final</th><th>Valor</th></tr>
              </thead>
              <tbody>
                {filtrados.map((p) => (
                  <tr key={p.id} className={estaParado(p) ? "parado" : ""}>
                    <td><Link href={`/processos/${p.id}`}>{p.numero ? `${p.numero} · ` : ""}{p.titulo}</Link></td>
                    <td>{p.modalidade}</td>
                    <td>{(p.documentos ?? []).map(siglaDocumento).join(" + ")}{p.documento_final ? ` → ${p.documento_final}` : ""}</td>
                    <td>{nome(p.responsavel_id)}</td>
                    <td>{nomeEtapa(p.etapa)}</td>
                    <td>{p.rodadas_ajuste || "—"}</td>
                    <td>{formatarData(p.data_envio_licitacao)}</td>
                    <td>{formatarData(p.data_aprovacao_licitacao)}</td>
                    <td>{formatarData(p.data_devolucao_assinados)}</td>
                    <td>{formatarData(p.data_recebimento_final)}</td>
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
