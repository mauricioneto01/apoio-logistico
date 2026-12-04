"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import type { Norma } from "@/lib/tipos";

const CATEGORIAS = ["Lei", "Instrução Normativa", "Portaria CRECI-SC", "Resolução", "Conceito", "Procedimento interno", "Referência", "Outro"];
const VAZIA = { titulo: "", categoria: "Portaria CRECI-SC", resumo: "", link: "" };

export default function Normas() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [normas, setNormas] = useState<Norma[]>([]);
  const [busca, setBusca] = useState("");
  const [cat, setCat] = useState("");
  const [form, setForm] = useState<(typeof VAZIA & { id?: string }) | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const { data, error } = await supabase().from("normas").select("*").order("categoria").order("titulo");
    if (error) setErro(error.message.includes("normas") ? "A tabela de normas ainda não existe: rode a atualização 4 no SQL Editor do Supabase." : error.message);
    setNormas((data ?? []) as Norma[]);
  }, []);
  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  const filtradas = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return normas.filter((n) => (!cat || n.categoria === cat) && (!b || `${n.titulo} ${n.resumo ?? ""}`.toLowerCase().includes(b)));
  }, [normas, busca, cat]);
  const categoriasUsadas = Array.from(new Set(normas.map((n) => n.categoria)));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setErro("");
    const dados = { titulo: form.titulo.trim(), categoria: form.categoria, resumo: form.resumo.trim() || null, link: form.link.trim() || null };
    const { error } = form.id
      ? await supabase().from("normas").update(dados).eq("id", form.id)
      : await supabase().from("normas").insert(dados);
    if (error) return setErro(error.message);
    setForm(null);
    carregar();
  }

  async function excluir(n: Norma) {
    if (!confirm(`Excluir "${n.titulo}"?`)) return;
    const { error } = await supabase().from("normas").delete().eq("id", n.id);
    if (error) setErro(error.message);
    carregar();
  }

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Normas e conceitos</h1>
          <span className="espaco" />
          {ehGestora && <button className="primario" onClick={() => setForm({ ...VAZIA })}>+ Nova norma</button>}
        </div>
        <div className="aviso">
          Consulta rápida para o dia a dia das contratações. São resumos de apoio: vale sempre o texto oficial (use o link).
          {ehGestora
            ? " Como gestor, você cadastra aqui as portarias e regulamentos do CRECI-SC, com o link do documento."
            : " As portarias e regulamentos do CRECI-SC são cadastrados pelo gestor."}
        </div>
        {erro && <div className="erro">{erro}</div>}

        <div className="filtros">
          <div className="busca">
            <label>Buscar</label>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: pesquisa de preços, aditivo, ETP..." />
          </div>
          <div>
            <label>Tipo</label>
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Todos</option>
              {categoriasUsadas.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <section className="caixa">
          {filtradas.length === 0 && <p className="suave">Nada encontrado.</p>}
          {filtradas.map((n) => (
            <div className="norma" key={n.id}>
              <h3>{n.titulo} <span className="etiqueta cinza" style={{ marginLeft: 6 }}>{n.categoria}</span></h3>
              {n.resumo && <p>{n.resumo}</p>}
              <div className="linha">
                {n.link && /^https?:\/\//i.test(n.link) && <a href={n.link} target="_blank" rel="noopener noreferrer">Abrir documento oficial ↗</a>}
                <span className="espaco" />
                {ehGestora && <>
                  <button onClick={() => setForm({ id: n.id, titulo: n.titulo, categoria: n.categoria, resumo: n.resumo ?? "", link: n.link ?? "" })}>Editar</button>
                  <button className="perigo" onClick={() => excluir(n)}>Excluir</button>
                </>}
              </div>
            </div>
          ))}
        </section>
      </main>

      {form && (
        <div className="modal-fundo" onClick={() => setForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{form.id ? "Editar norma" : "Nova norma"}</h2>
            <form onSubmit={salvar} className="grade-form">
              <div style={{ gridColumn: "1 / -1" }}>
                <label>Título *</label>
                <input required value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder="Ex.: Portaria nº 00/2026 – Dispensa de licitação" />
              </div>
              <div>
                <label>Tipo</label>
                <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
                  {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label>Link do documento (PDF ou página oficial)</label>
                <input type="url" pattern="https?://.*" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://..." />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label>Resumo (o que o colega precisa saber)</label>
                <textarea rows={5} value={form.resumo} onChange={(e) => setForm({ ...form, resumo: e.target.value })} />
              </div>
              {erro && <div className="erro" style={{ gridColumn: "1 / -1" }}>{erro}</div>}
              <div className="linha" style={{ gridColumn: "1 / -1" }}>
                <span className="espaco" />
                <button type="button" onClick={() => setForm(null)}>Cancelar</button>
                <button className="primario">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
