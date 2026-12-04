"use client";
import { useState } from "react";
import { notificar } from "@/lib/notificar";
import { supabase } from "@/lib/supabase";
import { DOCUMENTOS, type Perfil } from "@/lib/tipos";
import { useListas } from "@/lib/useListas";
import SeletorDocumentos from "./SeletorDocumentos";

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
  const [modalidade, setModalidade] = useState("Nova contratação");
  const [documentos, setDocumentos] = useState<string[]>([DOCUMENTOS[0], DOCUMENTOS[2]]);
  const [documentoFinal, setDocumentoFinal] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [responsavel, setResponsavel] = useState(perfil.id);
  const [dataOrcamento, setDataOrcamento] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const listas = useListas();

  function mudarModalidade(m: string) {
    setModalidade(m);
    // Sugere o FD correto para a modalidade
    setDocumentos((docs) => {
      const semFd = docs.filter((d) => !d.startsWith("FD"));
      return [...semFd, m === "Nova contratação" ? DOCUMENTOS[2] : DOCUMENTOS[3]];
    });
    if (m === "Aditamento") setDocumentoFinal("Termo Aditivo");
  }

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    if (!documentos.length) return setErro("Marque pelo menos um documento (ETP e/ou FD).");
    setSalvando(true);
    const { data, error } = await supabase()
      .from("processos")
      .insert({
        titulo,
        numero: numero || null,
        modalidade,
        documentos,
        documento_final: documentoFinal || null,
        fornecedor: fornecedor || null,
        responsavel_id: responsavel,
        data_orcamento: dataOrcamento || null,
      })
      .select("id")
      .single();
    setSalvando(false);
    if (error) return setErro(error.message);
    notificar({ processoId: data.id, acao: "Processo criado" });
    aoCriar(data.id);
  }

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Novo processo</h2>
        <form onSubmit={criar} className="grade-form">
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Objeto da contratação *</label>
            <input required value={titulo} onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Serviço de manutenção do ar-condicionado da sede" />
          </div>
          <div>
            <label>Nº do processo</label>
            <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Ex.: 123/2026" />
          </div>
          <div>
            <label>Modalidade</label>
            <select value={modalidade} onChange={(e) => mudarModalidade(e.target.value)}>
              {listas.modalidades.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Documentos a preencher</label>
            <SeletorDocumentos valor={documentos} aoMudar={setDocumentos} />
          </div>
          <div>
            <label>Documento final esperado</label>
            <select value={documentoFinal} onChange={(e) => setDocumentoFinal(e.target.value)}>
              <option value="">Ainda não definido</option>
              {listas.documentosFinais.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label>Fornecedor / prestador</label>
            <input value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} />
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
