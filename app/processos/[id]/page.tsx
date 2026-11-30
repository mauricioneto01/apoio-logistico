"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import {
  CATEGORIAS_ANEXO, ETAPAS, TIPOS, diasDesde, estaParado, formatarData,
  type Anexo, type EventoHistorico, type Perfil, type Processo,
} from "@/lib/tipos";

function limparNome(nome: string) {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");
}

function tamanho(b: number | null) {
  if (!b) return "";
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export default function DetalheProcesso() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { perfil, carregando, ehGestora } = useSessao();
  const [proc, setProc] = useState<Processo | null>(null);
  const [form, setForm] = useState<Partial<Processo>>({});
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [historico, setHistorico] = useState<EventoHistorico[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [categoria, setCategoria] = useState("Orçamento");
  const [enviando, setEnviando] = useState(false);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  const carregar = useCallback(async () => {
    const db = supabase();
    const [p, a, h, e] = await Promise.all([
      db.from("processos").select("*").eq("id", id).maybeSingle(),
      db.from("anexos").select("*").eq("processo_id", id).order("criado_em", { ascending: false }),
      db.from("historico").select("*").eq("processo_id", id).order("criado_em", { ascending: false }),
      db.from("perfis").select("*").order("nome"),
    ]);
    if (!p.data) { setNaoEncontrado(true); return; }
    setProc(p.data as Processo);
    setForm(p.data as Processo);
    setAnexos((a.data ?? []) as Anexo[]);
    setHistorico((h.data ?? []) as EventoHistorico[]);
    setEquipe((e.data ?? []) as Perfil[]);
  }, [id]);

  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  const nome = (uid: string | null) => equipe.find((p) => p.id === uid)?.nome ?? "—";
  const campo = <K extends keyof Processo>(k: K, v: Processo[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true); setErro(""); setMsg("");
    const { error } = await supabase().from("processos").update({
      titulo: form.titulo,
      numero: form.numero || null,
      tipo: form.tipo,
      etapa: form.etapa,
      status: form.status,
      responsavel_id: form.responsavel_id,
      data_orcamento: form.data_orcamento || null,
      data_envio_licitacao: form.data_envio_licitacao || null,
      data_retorno_licitacao: form.data_retorno_licitacao || null,
      resultado_revisao: form.resultado_revisao || null,
      valor: form.valor === null || form.valor === undefined || (form.valor as unknown) === "" ? null : Number(form.valor),
      observacoes: form.observacoes || null,
    }).eq("id", id);
    setSalvando(false);
    if (error) return setErro(error.message);
    setMsg("Alterações salvas.");
    carregar();
  }

  async function enviarArquivos(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    setEnviando(true); setErro("");
    for (const arq of Array.from(arquivos)) {
      const caminho = `${id}/${crypto.randomUUID()}-${limparNome(arq.name)}`;
      const up = await supabase().storage.from("anexos").upload(caminho, arq, { contentType: arq.type || undefined });
      if (up.error) { setErro(`Falha ao enviar ${arq.name}: ${up.error.message}`); continue; }
      const ins = await supabase().from("anexos").insert({
        processo_id: id, nome_arquivo: arq.name, caminho, categoria, tamanho: arq.size, tipo_mime: arq.type || null,
      });
      if (ins.error) setErro(ins.error.message);
    }
    setEnviando(false);
    carregar();
  }

  async function abrir(a: Anexo) {
    const { data, error } = await supabase().storage.from("anexos").createSignedUrl(a.caminho, 300, { download: a.nome_arquivo });
    if (error) return setErro(error.message);
    window.open(data.signedUrl, "_blank");
  }

  async function removerAnexo(a: Anexo) {
    if (!confirm(`Remover o anexo "${a.nome_arquivo}"?`)) return;
    await supabase().storage.from("anexos").remove([a.caminho]);
    const { error } = await supabase().from("anexos").delete().eq("id", a.id);
    if (error) setErro(error.message);
    carregar();
  }

  async function excluir() {
    if (!confirm("Excluir este processo e todos os anexos? Esta ação não pode ser desfeita.")) return;
    if (anexos.length) await supabase().storage.from("anexos").remove(anexos.map((a) => a.caminho));
    const { error } = await supabase().from("processos").delete().eq("id", id);
    if (error) return setErro(error.message);
    router.replace("/");
  }

  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;
  if (naoEncontrado) return <><Topo perfil={perfil} /><main><p>Processo não encontrado ou sem permissão de acesso.</p><Link href="/">Voltar</Link></main></>;
  if (!proc) return <><Topo perfil={perfil} /><main className="suave">Carregando...</main></>;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <p><Link href="/">← Voltar ao quadro</Link></p>
        <div className="linha" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>{proc.numero ? `${proc.numero} · ` : ""}{proc.titulo}</h1>
          {estaParado(proc) && <span className="etiqueta parado">Parado há {diasDesde(proc.etapa_alterada_em)} dias</span>}
        </div>
        <p className="suave">Responsável: {nome(proc.responsavel_id)} · Criado em {formatarData(proc.criado_em)} · Na etapa atual desde {formatarData(proc.etapa_alterada_em)}</p>

        <div className="grade-detalhe">
          <div>
            <form className="caixa" onSubmit={salvar}>
              <h2>Dados do processo</h2>
              <div className="grade-form">
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Descrição / objeto</label>
                  <input required value={form.titulo ?? ""} onChange={(e) => campo("titulo", e.target.value)} />
                </div>
                <div>
                  <label>Nº do processo / documento</label>
                  <input value={form.numero ?? ""} onChange={(e) => campo("numero", e.target.value)} />
                </div>
                <div>
                  <label>Tipo</label>
                  <select value={form.tipo} onChange={(e) => campo("tipo", e.target.value)}>
                    {TIPOS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label>Etapa</label>
                  <select value={form.etapa} onChange={(e) => campo("etapa", e.target.value as Processo["etapa"])}>
                    {ETAPAS.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => campo("status", e.target.value as Processo["status"])}>
                    <option value="pendente">Pendente</option>
                    <option value="resolvido">Resolvido</option>
                  </select>
                </div>
                <div>
                  <label>Data do orçamento</label>
                  <input type="date" value={form.data_orcamento ?? ""} onChange={(e) => campo("data_orcamento", e.target.value)} />
                </div>
                <div>
                  <label>Data de envio à licitação</label>
                  <input type="date" value={form.data_envio_licitacao ?? ""} onChange={(e) => campo("data_envio_licitacao", e.target.value)} />
                </div>
                <div>
                  <label>Data de retorno da licitação</label>
                  <input type="date" value={form.data_retorno_licitacao ?? ""} onChange={(e) => campo("data_retorno_licitacao", e.target.value)} />
                </div>
                <div>
                  <label>Revisão do orçamento</label>
                  <select value={form.resultado_revisao ?? ""} onChange={(e) => campo("resultado_revisao", (e.target.value || null) as Processo["resultado_revisao"])}>
                    <option value="">Ainda não revisado</option>
                    <option value="mantido">Orçamento se mantém</option>
                    <option value="atualizado">Orçamento atualizado</option>
                  </select>
                </div>
                <div>
                  <label>Valor (R$)</label>
                  <input type="number" step="0.01" value={form.valor ?? ""} onChange={(e) => campo("valor", e.target.value as unknown as number)} />
                </div>
                {ehGestora && (
                  <div>
                    <label>Responsável</label>
                    <select value={form.responsavel_id} onChange={(e) => campo("responsavel_id", e.target.value)}>
                      {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </select>
                  </div>
                )}
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Observações</label>
                  <textarea value={form.observacoes ?? ""} onChange={(e) => campo("observacoes", e.target.value)} />
                </div>
              </div>
              {erro && <div className="erro">{erro}</div>}
              {msg && <div className="suave" style={{ marginTop: 8 }}>{msg}</div>}
              <div className="linha" style={{ marginTop: 14 }}>
                <button type="button" className="perigo" onClick={excluir}>Excluir processo</button>
                <span className="espaco" />
                <button className="primario" disabled={salvando}>{salvando ? "Salvando..." : "Salvar"}</button>
              </div>
            </form>

            <section className="caixa">
              <h2>Anexos ({anexos.length})</h2>
              <div className="linha" style={{ marginBottom: 12 }}>
                <div style={{ minWidth: 180 }}>
                  <label>Tipo do documento</label>
                  <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                    {CATEGORIAS_ANEXO.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label>Arquivos (PDF, Word, Excel, imagens... até 50 MB cada)</label>
                  <input type="file" multiple disabled={enviando} onChange={(e) => { enviarArquivos(e.target.files); e.target.value = ""; }} />
                </div>
              </div>
              {enviando && <p className="suave">Enviando...</p>}
              {anexos.length === 0 ? <p className="suave">Nenhum documento anexado ainda.</p> : (
                <ul className="lista-anexos">
                  {anexos.map((a) => (
                    <li key={a.id}>
                      <span className="etiqueta">{a.categoria}</span>
                      <span className="nome">
                        <a href="#" onClick={(e) => { e.preventDefault(); abrir(a); }}>{a.nome_arquivo}</a>
                        <br /><small className="suave">{tamanho(a.tamanho)} · {nome(a.enviado_por)} · {formatarData(a.criado_em)}</small>
                      </span>
                      <button className="perigo" onClick={() => removerAnexo(a)}>Remover</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="caixa">
            <h2>Histórico</h2>
            <ul className="historico">
              {historico.map((h) => (
                <li key={h.id}>
                  {h.acao}
                  <small>{nome(h.usuario_id)} · {new Date(h.criado_em).toLocaleString("pt-BR")}</small>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
    </>
  );
}
