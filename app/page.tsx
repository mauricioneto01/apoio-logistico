"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Topo from "@/components/Topo";
import NovoProcesso from "@/components/NovoProcesso";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import {
  ETAPAS, TIPOS, DIAS_PARADO, diasDesde, estaParado, formatarData,
  type Etapa, type Perfil, type Processo,
} from "@/lib/tipos";

export default function Quadro() {
  const router = useRouter();
  const { perfil, carregando, ehGestora } = useSessao();
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [novo, setNovo] = useState(false);
  const [sobre, setSobre] = useState<Etapa | null>(null);

  const [fPessoa, setFPessoa] = useState("");
  const [fTipo, setFTipo] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fBusca, setFBusca] = useState("");
  const [fParados, setFParados] = useState(false);

  const carregar = useCallback(async () => {
    const [pr, eq] = await Promise.all([
      supabase().from("processos").select("*").order("atualizado_em", { ascending: false }),
      supabase().from("perfis").select("*").order("nome"),
    ]);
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
      (!fTipo || p.tipo === fTipo) &&
      (!fStatus || p.status === fStatus) &&
      (!fParados || estaParado(p)) &&
      (!busca || `${p.titulo} ${p.numero ?? ""} ${p.observacoes ?? ""}`.toLowerCase().includes(busca))
    );
  }, [processos, fPessoa, fTipo, fStatus, fBusca, fParados]);

  async function mover(id: string, etapa: Etapa) {
    const atual = processos.find((p) => p.id === id);
    if (!atual || atual.etapa === etapa) return;
    setProcessos((lista) => lista.map((p) => (p.id === id ? { ...p, etapa } : p)));
    const { data, error } = await supabase().from("processos").update({ etapa }).eq("id", id).select().single();
    if (error) { setErro(error.message); carregar(); return; }
    setProcessos((lista) => lista.map((p) => (p.id === id ? (data as Processo) : p)));
  }

  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;

  const parados = processos.filter(estaParado).length;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>{ehGestora ? "Quadro geral do setor" : "Meus processos"}</h1>
          <span className="espaco" />
          <button className="primario" onClick={() => setNovo(true)}>+ Novo processo</button>
        </div>

        {parados > 0 && (
          <div className="aviso">
            {parados} processo(s) parado(s) há {DIAS_PARADO} dias ou mais na mesma etapa.{" "}
            <a href="#" onClick={(e) => { e.preventDefault(); setFParados(true); }}>Mostrar só esses</a>
          </div>
        )}

        <div className="filtros">
          <div className="busca">
            <label>Buscar</label>
            <input value={fBusca} onChange={(e) => setFBusca(e.target.value)} placeholder="Descrição, nº ou observação" />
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
            <label>Tipo</label>
            <select value={fTipo} onChange={(e) => setFTipo(e.target.value)}>
              <option value="">Todos</option>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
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
                className={`coluna ${sobre === etapa.id ? "sobre" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setSobre(etapa.id); }}
                onDragLeave={() => setSobre(null)}
                onDrop={(e) => { e.preventDefault(); setSobre(null); mover(e.dataTransfer.getData("text/plain"), etapa.id); }}
              >
                <h3>{etapa.nome} <span>{cartoes.length}</span></h3>
                {cartoes.map((p) => {
                  const parado = estaParado(p);
                  return (
                    <article
                      key={p.id}
                      className={`cartao ${parado ? "parado" : ""}`}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                      onClick={() => router.push(`/processos/${p.id}`)}
                    >
                      <div className="linha" style={{ gap: 6 }}>
                        <span className="etiqueta">{p.tipo}</span>
                        <span className={`etiqueta ${p.status}`}>{p.status === "pendente" ? "Pendente" : "Resolvido"}</span>
                        {parado && <span className="etiqueta parado">Parado {diasDesde(p.etapa_alterada_em)}d</span>}
                      </div>
                      <Link href={`/processos/${p.id}`} className="titulo" onClick={(e) => e.stopPropagation()}>
                        {p.numero ? `${p.numero} · ` : ""}{p.titulo}
                      </Link>
                      <div className="meta">
                        {ehGestora && <span>👤 {nomePessoa(p.responsavel_id)}</span>}
                        <span>Orçamento: {formatarData(p.data_orcamento)}</span>
                        {p.data_envio_licitacao && <span>Enviado: {formatarData(p.data_envio_licitacao)}</span>}
                        {p.data_retorno_licitacao && <span>Retorno: {formatarData(p.data_retorno_licitacao)}</span>}
                        {p.resultado_revisao && <span>Revisão: orçamento {p.resultado_revisao}</span>}
                      </div>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
        <p className="suave" style={{ marginTop: 12 }}>
          Dica: arraste o cartão para outra coluna para mudar a etapa. As datas de envio e retorno da licitação são preenchidas automaticamente ao mover.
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
