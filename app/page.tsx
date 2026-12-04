"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Topo from "@/components/Topo";
import NovoProcesso from "@/components/NovoProcesso";
import { supabase } from "@/lib/supabase";
import { useListas } from "@/lib/useListas";
import { notificar } from "@/lib/notificar";
import { useSessao } from "@/lib/useSessao";
import {
  ETAPAS, DOCUMENTOS, MIN_ORCAMENTOS, DIAS_PARADO, diasDesde, estaParado, formatarData,
  nomeEtapa, progressoChecklist, siglaDocumento, situacaoContrato, situacaoOrcamento,
  type Contrato, type Etapa, type Perfil, type Processo,
} from "@/lib/tipos";

export default function Quadro() {
  const router = useRouter();
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [novo, setNovo] = useState(false);
  const [sobre, setSobre] = useState<Etapa | null>(null);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [orcVencido, setOrcVencido] = useState<Set<string>>(new Set());
  const [qtdOrc, setQtdOrc] = useState<Record<string, number>>({});
  const listas = useListas();

  const [fPessoa, setFPessoa] = useState("");
  const [fModalidade, setFModalidade] = useState("");
  const [fDocumento, setFDocumento] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fBusca, setFBusca] = useState("");
  const [fParados, setFParados] = useState(false);

  const carregar = useCallback(async () => {
    const [pr, eq, ct, oc] = await Promise.all([
      supabase().from("processos").select("*").order("atualizado_em", { ascending: false }),
      supabase().from("perfis").select("*").order("nome"),
      supabase().from("contratos").select("*").order("data_fim"),
      supabase().from("orcamentos").select("processo_id, data_validade"),
    ]);
    setContratos((ct.data ?? []) as Contrato[]);
    const cont: Record<string, number> = {};
    ((oc.data ?? []) as { processo_id: string }[]).forEach((o) => { cont[o.processo_id] = (cont[o.processo_id] ?? 0) + 1; });
    setQtdOrc(cont);
    setOrcVencido(new Set(((oc.data ?? []) as { processo_id: string; data_validade: string | null }[])
      .filter((o) => situacaoOrcamento(o).classe === "vencido").map((o) => o.processo_id)));
    if (pr.error) setErro(pr.error.message);
    setProcessos((pr.data ?? []) as Processo[]);
    setEquipe((eq.data ?? []) as Perfil[]);
  }, []);

  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  const nomePessoa = (id: string) => equipe.find((p) => p.id === id)?.nome ?? "—";

  const filtrados = useMemo(() => {
    const busca = fBusca.trim().toLowerCase();
    return processos.filter((p) =>
      (!fPessoa || p.responsavel_id === fPessoa) &&
      (!fModalidade || p.modalidade === fModalidade) &&
      (!fDocumento || p.documentos?.includes(fDocumento)) &&
      (!fStatus || p.status === fStatus) &&
      (!fParados || estaParado(p)) &&
      (!busca || `${p.titulo} ${p.numero ?? ""} ${p.fornecedor ?? ""} ${p.analista_licitacao ?? ""} ${p.observacoes ?? ""}`.toLowerCase().includes(busca))
    );
  }, [processos, fPessoa, fModalidade, fDocumento, fStatus, fBusca, fParados]);

  async function mover(id: string, etapa: Etapa) {
    const atual = processos.find((p) => p.id === id);
    if (!atual || atual.etapa === etapa) return;
    setProcessos((lista) => lista.map((p) => (p.id === id ? { ...p, etapa } : p)));
    const { data, error } = await supabase().from("processos").update({ etapa }).eq("id", id).select().single();
    if (error) { setErro(error.message); carregar(); return; }
    setProcessos((lista) => lista.map((p) => (p.id === id ? (data as Processo) : p)));
    notificar({ processoId: id, acao: `Etapa: ${nomeEtapa(atual.etapa)} → ${nomeEtapa(etapa)}` });
  }

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;

  const parados = processos.filter(estaParado).length;
  const aVencer = contratos.filter((c) => !c.processo_renovacao_id && situacaoContrato(c).nivel > 0);
  const urgentes = aVencer.filter((c) => situacaoContrato(c).nivel >= 3).length;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>{ehGestora ? "Quadro geral do setor" : "Meus processos"}</h1>
          <span className="espaco" />
          <button className="primario" onClick={() => setNovo(true)}>+ Novo processo</button>
        </div>

        {aVencer.length > 0 && (
          <div className={`aviso ${urgentes ? "perigo" : ""}`}>
            {aVencer.length} contrato(s) vencendo nos próximos 90 dias sem renovação iniciada
            {urgentes ? ` (${urgentes} com 30 dias ou menos ou já vencidos)` : ""}.{" "}
            <Link href="/contratos">Ver contratos</Link>
          </div>
        )}

        {parados > 0 && (
          <div className="aviso">
            {parados} processo(s) parado(s) há {DIAS_PARADO} dias ou mais na mesma etapa.{" "}
            <a href="#" onClick={(e) => { e.preventDefault(); setFParados(true); }}>Mostrar só esses</a>
          </div>
        )}

        <div className="filtros">
          <div className="busca">
            <label>Buscar</label>
            <input value={fBusca} onChange={(e) => setFBusca(e.target.value)} placeholder="Objeto, nº, fornecedor, analista..." />
          </div>
          {ehGestora && (
            <div>
              <label>Pessoa</label>
              <select value={fPessoa} onChange={(e) => setFPessoa(e.target.value)}>
                <option value="">Todas</option>
                {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
          )}
          <div>
            <label>Modalidade</label>
            <select value={fModalidade} onChange={(e) => setFModalidade(e.target.value)}>
              <option value="">Todas</option>
              {listas.modalidades.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label>Documento</label>
            <select value={fDocumento} onChange={(e) => setFDocumento(e.target.value)}>
              <option value="">Todos</option>
              {DOCUMENTOS.map((t) => <option key={t}>{t}</option>)}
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
            <label>&nbsp;</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 400, color: "inherit" }}>
              <input type="checkbox" style={{ width: "auto" }} checked={fParados} onChange={(e) => setFParados(e.target.checked)} />
              Só parados
            </label>
          </div>
        </div>

        {erro && <div className="erro">{erro}</div>}

        <div className="quadro">
          {ETAPAS.map((etapa) => {
            const cartoes = filtrados.filter((p) => p.etapa === etapa.id);
            return (
              <section
                key={etapa.id}
                data-etapa={etapa.id}
                className={`coluna ${sobre === etapa.id ? "sobre" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setSobre(etapa.id); }}
                onDragLeave={() => setSobre(null)}
                onDrop={(e) => { e.preventDefault(); setSobre(null); mover(e.dataTransfer.getData("text/plain"), etapa.id); }}
              >
                <h3 title={etapa.descricao}>{etapa.nome} <span>{cartoes.length}</span></h3>
                {cartoes.map((p) => {
                  const parado = estaParado(p);
                  const prog = progressoChecklist(p);
                  return (
                    <article
                      key={p.id}
                      className={`cartao ${parado ? "parado" : ""}`}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                      onClick={() => router.push(`/processos/${p.id}`)}
                    >
                      <div className="linha" style={{ gap: 6 }}>
                        <span className="etiqueta">{p.modalidade}</span>
                        {p.documento_final && <span className="etiqueta cinza">{p.documento_final}</span>}
                        {p.rodadas_ajuste > 0 && <span className="etiqueta pendente">{p.rodadas_ajuste} ajuste(s)</span>}
                        {parado && <span className="etiqueta parado">Parado {diasDesde(p.etapa_alterada_em)}d</span>}
                        {p.etapa === "elaboracao" && (qtdOrc[p.id] ?? 0) < MIN_ORCAMENTOS && p.modalidade !== "Aditamento" && (
                          <span className="etiqueta pendente">Orçamentos {qtdOrc[p.id] ?? 0}/{MIN_ORCAMENTOS}</span>
                        )}
                        {orcVencido.has(p.id) && p.etapa !== "concluido" && <span className="etiqueta parado">Orçamento vencido</span>}
                      </div>
                      <Link href={`/processos/${p.id}`} className="titulo" onClick={(e) => e.stopPropagation()}>
                        {p.numero ? `${p.numero} · ` : ""}{p.titulo}
                      </Link>
                      <div className="meta">
                        {ehGestora && <span>👤 {nomePessoa(p.responsavel_id)}</span>}
                        <span>📄 {(p.documentos ?? []).map(siglaDocumento).join(" + ") || "—"}</span>
                        {p.fornecedor && <span>🏢 {p.fornecedor}</span>}
                        {p.analista_licitacao && <span>Licitação: {p.analista_licitacao}</span>}
                        {p.data_envio_licitacao && <span>Enviado à Licitação: {formatarData(p.data_envio_licitacao)}</span>}
                        {p.prazo_entrega && p.etapa !== "concluido" && <span>Prazo de entrega: {formatarData(p.prazo_entrega)}</span>}
                        {prog.total > 0 && <span className="progresso">✔ checklist {prog.feitos}/{prog.total}</span>}
                      </div>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
        <p className="suave" style={{ marginTop: 12 }}>
          Dica: arraste o cartão para outra coluna para mudar a etapa. As datas (envio à Licitação, aprovação, devolução dos assinados, recebimento do documento final) são preenchidas automaticamente ao mover. Passe o mouse no nome da coluna para ver o que fazer em cada etapa.
        </p>
      </main>
      {novo && (
        <NovoProcesso
          perfil={perfil}
          equipe={equipe}
          aoFechar={() => setNovo(false)}
          aoCriar={(id) => router.push(`/processos/${id}`)}
        />
      )}
    </>
  );
}
