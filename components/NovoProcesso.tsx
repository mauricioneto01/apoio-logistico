"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { TIPOS, type Perfil } from "@/lib/tipos";

export default function NovoProcesso({
  perfil, equipe, aoFechar, aoCriar,
}: {
  perfil: Perfil;
  equipe: Perfil[];
  aoFechar: () => void;
  aoCriar: (id: string) => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [numero, setNumero] = useState("");
  const [tipo, setTipo] = useState("Orçamento");
  const [responsavel, setResponsavel] = useState(perfil.id);
  const [dataOrcamento, setDataOrcamento] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const { data, error } = await supabase()
      .from("processos")
      .insert({
        titulo,
        numero: numero || null,
        tipo,
        responsavel_id: responsavel,
        data_orcamento: dataOrcamento || null,
      })
      .select("id")
      .single();
    setSalvando(false);
    if (error) return setErro(error.message);
    aoCriar(data.id);
  }

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Novo processo</h2>
        <form onSubmit={criar} className="grade-form">
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Descrição / objeto *</label>
            <input required value={titulo} onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Aquisição de cadeiras para a delegacia de Joinville" />
          </div>
          <div>
            <label>Nº do processo / documento</label>
            <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Ex.: 123/2026" />
          </div>
          <div>
            <label>Tipo</label>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label>Data do orçamento</label>
            <input type="date" value={dataOrcamento} onChange={(e) => setDataOrcamento(e.target.value)} />
          </div>
          {perfil.papel === "gestora" && (
            <div>
              <label>Responsável</label>
              <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
                {equipe.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
          )}
          {erro && <div className="erro" style={{ gridColumn: "1 / -1" }}>{erro}</div>}
          <div className="linha" style={{ gridColumn: "1 / -1" }}>
            <span className="espaco" />
            <button type="button" onClick={aoFechar}>Cancelar</button>
            <button className="primario" disabled={salvando}>Criar</button>
          </div>
        </form>
      </div>
    </div>
  );
}
