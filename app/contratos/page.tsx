"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import {
  DOCUMENTOS, formatarData, formatarValor, situacaoContrato,
  type Contrato, type Perfil,
} from "@/lib/tipos";

const vazio = { numero: "", objeto: "", fornecedor: "", data_inicio: "", data_fim: "", valor: "", observacoes: "", responsavel_id: "" };

export default function Contratos() {
  const router = useRouter();
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [filtro, setFiltro] = useState<"avencer" | "todos">("todos");
  const [editando, setEditando] = useState<(typeof vazio & { id?: string }) | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const [c, e] = await Promise.all([
      supabase().from("contratos").select("*").order("data_fim"),
      supabase().from("perfis").select("*").order("nome"),
    ]);
    if (c.error) setErro(c.error.message);
    setContratos((c.data ?? []) as Contrato[]);
    setEquipe((e.data ?? []) as Perfil[]);
  }, []);
  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  const lista = useMemo(
    () => contratos.filter((c) => filtro === "todos" || situacaoContrato(c).nivel >= 1),
    [contratos, filtro]
  );

  const nome = (id: string) => equipe.find((p) => p.id === id)?.nome ?? "—";

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!editando) return;
    setErro("");
    const dados = {
      numero: editando.numero || null,
      objeto: editando.objeto,
      fornecedor: editando.fornecedor || null,
      data_inicio: editando.data_inicio || null,
      data_fim: editando.data_fim,
      valor: editando.valor === "" ? null : Number(editando.valor),
      observacoes: editando.observacoes || null,
      ...(ehGestora && editando.responsavel_id ? { responsavel_id: editando.responsavel_id } : {}),
    };
    const r = editando.id
      ? await supabase().from("contratos").update(dados).eq("id", editando.id)
      : await supabase().from("contratos").insert(dados);
    if (r.error) return setErro(r.error.message);
    setEditando(null);
    carregar();
  }

  async function excluir(c: Contrato) {
    if (!confirm(`Excluir o contrato "${c.objeto}"?`)) return;
    const { error } = await supabase().from("contratos").delete().eq("id", c.id);
    if (error) setErro(error.message);
    carregar();
  }

  async function iniciarRenovacao(c: Contrato) {
    if (!confirm(`Criar um processo de renovação para "${c.objeto}"?`)) return;
    const { data, error } = await supabase().from("processos").insert({
      titulo: `Renovação: ${c.objeto}${c.numero ? ` (contrato ${c.numero})` : ""}`,
      modalidade: "Renovação",
      documentos: [DOCUMENTOS[3]],
      documento_final: "Termo Aditivo",
      fornecedor: c.fornecedor,
      responsavel_id: c.responsavel_id,
      observacoes: `Contrato vigente até ${formatarData(c.data_fim)}.`,
    }).select("id").single();
    if (error) return setErro(error.message);
    await supabase().from("contratos").update({ processo_renovacao_id: data.id }).eq("id", c.id);
    router.push(`/processos/${data.id}`);
  }

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;

  const contagem = (n: number) => contratos.filter((c) => situacaoContrato(c).nivel === n).length;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Contratos e vigências</h1>
          <span className="espaco" />
          <button className="primario" onClick={() => setEditando({ ...vazio, responsavel_id: perfil.id })}>+ Novo contrato</button>
        </div>

        <div className="painel-cartoes">
          <div className={`indicador ${contagem(4) ? "alerta" : ""}`}><div className="numero">{contagem(4)}</div><div className="rotulo">Vencidos</div></div>
          <div className={`indicador ${contagem(3) ? "alerta" : ""}`}><div className="numero">{contagem(3)}</div><div className="rotulo">Vencem em até 30 dias</div></div>
          <div className="indicador"><div className="numero">{contagem(2)}</div><div className="rotulo">Vencem em 31 a 60 dias</div></div>
          <div className="indicador"><div className="numero">{contagem(1)}</div><div className="rotulo">Vencem em 61 a 90 dias</div></div>
          <div className="indicador"><div className="numero">{contratos.length}</div><div className="rotulo">Contratos cadastrados</div></div>
        </div>

        <div className="filtros">
          <div>
            <label>Mostrar</label>
            <select value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
              <option value="todos">Todos os contratos</option>
              <option value="avencer">Só vencidos ou a vencer em 90 dias</option>
            </select>
          </div>
        </div>

        {erro && <div className="erro">{erro}</div>}

        <div className="tabela-rolagem caixa" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr><th>Contrato</th><th>Fornecedor</th>{ehGestora && <th>Responsável</th>}<th>Vigência</th><th>Situação</th><th>Valor</th><th>Renovação</th><th></th></tr>
            </thead>
            <tbody>
              {lista.length === 0 && (
                <tr><td colSpan={8} className="suave">Nenhum contrato {filtro === "avencer" ? "a vencer nos próximos 90 dias" : "cadastrado ainda"}.</td></tr>
              )}
              {lista.map((c) => {
                const s = situacaoContrato(c);
                return (
                  <tr key={c.id} className={s.classe}>
                    <td><b>{c.numero ? `${c.numero} · ` : ""}{c.objeto}</b>{c.observacoes && <div className="suave">{c.observacoes}</div>}</td>
                    <td>{c.fornecedor ?? "—"}</td>
                    {ehGestora && <td>{nome(c.responsavel_id)}</td>}
                    <td>{formatarData(c.data_inicio)} a {formatarData(c.data_fim)}</td>
                    <td><span className={`sit ${s.classe}`}>{s.texto}</span></td>
                    <td>{formatarValor(c.valor)}</td>
                    <td>
                      {c.processo_renovacao_id
                        ? <Link href={`/processos/${c.processo_renovacao_id}`}>Ver processo</Link>
                        : <button onClick={() => iniciarRenovacao(c)}>Iniciar renovação</button>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button onClick={() => setEditando({
                        id: c.id, numero: c.numero ?? "", objeto: c.objeto, fornecedor: c.fornecedor ?? "",
                        data_inicio: c.data_inicio ?? "", data_fim: c.data_fim, valor: c.valor == null ? "" : String(c.valor),
                        observacoes: c.observacoes ?? "", responsavel_id: c.responsavel_id,
                      })}>Editar</button>{" "}
                      <button className="perigo" onClick={() => excluir(c)}>Excluir</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="suave">Os avisos aparecem com 90, 60 e 30 dias antes do fim da vigência. “Iniciar renovação” cria o processo de renovação (FD Renovação e Aditamento) já preenchido.</p>
      </main>

      {editando && (
        <div className="modal-fundo" onClick={() => setEditando(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editando.id ? "Editar contrato" : "Novo contrato"}</h2>
            <form onSubmit={salvar} className="grade-form">
              <div style={{ gridColumn: "1 / -1" }}>
                <label>Objeto *</label>
                <input required value={editando.objeto} onChange={(e) => setEditando({ ...editando, objeto: e.target.value })} />
              </div>
              <div><label>Nº do contrato</label><input value={editando.numero} onChange={(e) => setEditando({ ...editando, numero: e.target.value })} /></div>
              <div><label>Fornecedor</label><input value={editando.fornecedor} onChange={(e) => setEditando({ ...editando, fornecedor: e.target.value })} /></div>
              <div><label>Início da vigência</label><input type="date" value={editando.data_inicio} onChange={(e) => setEditando({ ...editando, data_inicio: e.target.value })} /></div>
              <div><label>Fim da vigência *</label><input type="date" required value={editando.data_fim} onChange={(e) => setEditando({ ...editando, data_fim: e.target.value })} /></div>
              <div><label>Valor (R$)</label><input type="number" step="0.01" value={editando.valor} onChange={(e) => setEditando({ ...editando, valor: e.target.value })} /></div>
              {ehGestora && (
                <div>
                  <label>Responsável</label>
                  <select value={editando.responsavel_id} onChange={(e) => setEditando({ ...editando, responsavel_id: e.target.value })}>
                    {equipe.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </div>
              )}
              <div style={{ gridColumn: "1 / -1" }}>
                <label>Observações</label>
                <textarea value={editando.observacoes} onChange={(e) => setEditando({ ...editando, observacoes: e.target.value })} />
              </div>
              <div className="linha" style={{ gridColumn: "1 / -1" }}>
                <span className="espaco" />
                <button type="button" onClick={() => setEditando(null)}>Cancelar</button>
                <button className="primario">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
