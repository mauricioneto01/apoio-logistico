"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import SeletorDocumentos from "@/components/SeletorDocumentos";
import {
  ETAPAS, MIN_ORCAMENTOS, assinantes, defEtapa, diasDesde, estaParado,
  estadoItem, extras, formatarData, formatarValor, itensChecklist, itensDaEtapa, nomeEtapa, proximaEtapa,
  situacaoOrcamento, somarDias,
  type Anexo, type EstadoItem, type Etapa, type EventoHistorico, type Orcamento, type Perfil, type Processo,
} from "@/lib/tipos";
import { comAtual, useListas } from "@/lib/useListas";
import { notificar } from "@/lib/notificar";
import { emailDevolucaoAssinados, emailParaLicitacao, linkMailto, textoCompleto, type Config, type Email } from "@/lib/email";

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
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [proc, setProc] = useState<Processo | null>(null);
  const [form, setForm] = useState<Partial<Processo>>({});
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [historico, setHistorico] = useState<EventoHistorico[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [categoria, setCategoria] = useState("ETP");
  const [enviando, setEnviando] = useState(false);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [novoItem, setNovoItem] = useState("");
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [cfg, setCfg] = useState<Config>({});
  const hoje = () => new Date().toLocaleDateString("sv-SE");
  const orcVazio = () => ({ fornecedor: "", valor: "", data_orcamento: hoje(), data_validade: somarDias(hoje(), 60), observacao: "" });
  const [novoOrc, setNovoOrc] = useState(orcVazio);
  const [copiado, setCopiado] = useState("");
  const listas = useListas();

  const carregar = useCallback(async () => {
    const db = supabase();
    const [p, a, h, e, o, c] = await Promise.all([
      db.from("processos").select("*").eq("id", id).maybeSingle(),
      db.from("anexos").select("*").eq("processo_id", id).order("criado_em", { ascending: false }),
      db.from("historico").select("*").eq("processo_id", id).order("criado_em", { ascending: false }),
      db.from("perfis").select("*").order("nome"),
      db.from("orcamentos").select("*").eq("processo_id", id).order("valor"),
      db.from("configuracoes").select("*"),
    ]);
    setOrcamentos((o.data ?? []) as Orcamento[]);
    setCfg(Object.fromEntries(((c.data ?? []) as { chave: string; valor: string | null }[]).map((x) => [x.chave, x.valor ?? ""])));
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
      modalidade: form.modalidade,
      documentos: form.documentos,
      documento_final: form.documento_final || null,
      fornecedor: form.fornecedor || null,
      analista_licitacao: form.analista_licitacao || null,
      email_analista_licitacao: form.email_analista_licitacao || null,
      etapa: form.etapa,
      responsavel_id: form.responsavel_id,
      data_orcamento: form.data_orcamento || null,
      data_envio_licitacao: form.data_envio_licitacao || null,
      data_aprovacao_licitacao: form.data_aprovacao_licitacao || null,
      data_devolucao_assinados: form.data_devolucao_assinados || null,
      data_recebimento_final: form.data_recebimento_final || null,
      data_envio_prestador: form.data_envio_prestador || null,
      prazo_entrega: form.prazo_entrega || null,
      resultado_revisao: form.resultado_revisao || null,
      valor: form.valor === null || form.valor === undefined || (form.valor as unknown) === "" ? null : Number(form.valor),
      observacoes: form.observacoes || null,
    }).eq("id", id);
    setSalvando(false);
    if (error) return setErro(error.message);
    setMsg("Alterações salvas.");
    notificar({ processoId: id, acao: "Dados do processo atualizados" });
    carregar();
  }

  async function marcar(chave: string, valor: EstadoItem) {
    if (!proc) return;
    const checklist = { ...(proc.checklist ?? {}), [chave]: valor };
    setProc({ ...proc, checklist });
    const { error } = await supabase().from("processos").update({ checklist }).eq("id", id);
    if (error) { setErro(error.message); carregar(); }
  }

  async function salvarChecklist(checklist: Processo["checklist"]) {
    if (!proc) return;
    setProc({ ...proc, checklist });
    const { error } = await supabase().from("processos").update({ checklist }).eq("id", id);
    if (error) { setErro(error.message); carregar(); }
  }

  function adicionarExtra() {
    if (!proc || !novoItem.trim()) return;
    const lista = [...extras(proc), { id: crypto.randomUUID().slice(0, 8), texto: novoItem.trim() }];
    setNovoItem("");
    salvarChecklist({ ...(proc.checklist ?? {}), _extras: lista });
  }

  function removerExtra(xid: string) {
    if (!proc || !confirm("Remover este item do checklist?")) return;
    const c = { ...(proc.checklist ?? {}), _extras: extras(proc).filter((x) => x.id !== xid) };
    delete (c as Record<string, unknown>)[`extra.${xid}`];
    salvarChecklist(c);
  }

  async function adicionarOrcamento(ev: React.FormEvent) {
    ev.preventDefault();
    setErro("");
    const { error } = await supabase().from("orcamentos").insert({
      processo_id: id,
      fornecedor: novoOrc.fornecedor.trim(),
      valor: Number(novoOrc.valor),
      data_orcamento: novoOrc.data_orcamento || null,
      data_validade: novoOrc.data_validade || null,
      observacao: novoOrc.observacao.trim() || null,
    });
    if (error) return setErro(error.message);
    notificar({ processoId: id, acao: `Orçamento cadastrado: ${novoOrc.fornecedor.trim()}` });
    setNovoOrc(orcVazio());
    carregar();
  }

  async function removerOrcamento(o: Orcamento) {
    if (!confirm(`Remover o orçamento de ${o.fornecedor}?`)) return;
    const { error } = await supabase().from("orcamentos").delete().eq("id", o.id);
    if (error) setErro(error.message);
    carregar();
  }

  async function copiar(e: Email, qual: string) {
    try { await navigator.clipboard.writeText(textoCompleto(e)); setCopiado(qual); setTimeout(() => setCopiado(""), 2500); }
    catch { setErro("Não foi possível copiar. Use o botão de abrir no e-mail."); }
  }

  async function irPara(etapa: Etapa) {
    if (!proc) return;
    const pend = itensChecklist(proc).filter((i) => estadoItem(proc, `${proc.etapa}.${i.id}`).status !== "finalizado");
    if (etapa !== "ajustes" && pend.length &&
        !confirm(`Ainda há ${pend.length} item(ns) da etapa atual sem marcar. Avançar mesmo assim?`)) return;
    if (etapa === "analise_licitacao" && proc.etapa !== "ajustes" && proc.modalidade !== "Aditamento" && orcamentos.length < MIN_ORCAMENTOS &&
        !confirm(`Só há ${orcamentos.length} orçamento(s) cadastrado(s). A Licitação costuma pedir pelo menos ${MIN_ORCAMENTOS} fornecedores. Enviar mesmo assim?`)) return;
    setErro(""); setMsg("");
    const extra: Partial<Processo> = {};
    // Ao voltar dos ajustes, desmarca o checklist dos ajustes para a próxima rodada
    if (proc.etapa === "ajustes") {
      const c = { ...(proc.checklist ?? {}) };
      Object.keys(c).filter((k) => k.startsWith("ajustes.")).forEach((k) => delete c[k]);
      extra.checklist = c;
    }
    const { error } = await supabase().from("processos").update({ etapa, ...extra }).eq("id", id);
    if (error) return setErro(error.message);
    notificar({ processoId: id, acao: `Etapa: ${nomeEtapa(proc.etapa)} → ${nomeEtapa(etapa)}` });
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
    notificar({ processoId: id, acao: `${arquivos.length} anexo(s) enviado(s)` });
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

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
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
        <p className="suave">Responsável: {nome(proc.responsavel_id)} · Criado em {formatarData(proc.criado_em)} · Na etapa atual desde {formatarData(proc.etapa_alterada_em)}{proc.rodadas_ajuste > 0 ? ` · ${proc.rodadas_ajuste} rodada(s) de ajuste` : ""}</p>

        <div className="grade-detalhe">
          <div>
            <section className="caixa etapa-atual">
              <div className="trilha">
                {ETAPAS.filter((e) => e.id !== "ajustes" || proc.etapa === "ajustes" || proc.rodadas_ajuste > 0).map((e) => {
                  const ordem = ETAPAS.findIndex((x) => x.id === e.id);
                  const atual = ETAPAS.findIndex((x) => x.id === proc.etapa);
                  return <span key={e.id} className={e.id === proc.etapa ? "atual" : ordem < atual ? "feita" : ""}>{e.curto}</span>;
                })}
              </div>
              <h2>Etapa atual: {defEtapa(proc.etapa).nome}</h2>
              <p className="descricao">{defEtapa(proc.etapa).descricao}</p>
              {itensChecklist(proc).length > 0 && (() => {
                const pend = itensChecklist(proc).filter((i) => estadoItem(proc, `${proc.etapa}.${i.id}`).status !== "finalizado").length;
                return <p className="suave" style={{ margin: "4px 0" }}>{pend === 0 ? "✔ Checklist desta etapa finalizado." : `${pend} item(ns) pendente(s) nesta etapa. Veja o checklist abaixo.`}</p>;
              })()}
              {proc.etapa === "assinaturas" && (
                <div className="assinantes">
                  <b>Quem assina (Autentique):</b>
                  {proc.documentos.length === 0 ? " marque os documentos do processo abaixo." : (
                    <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                      {proc.documentos.map((d) => <li key={d}>{d}: {assinantes(d)}</li>)}
                    </ul>
                  )}
                  <div className="suave" style={{ marginTop: 4 }}>Envie os links primeiro para a Doriellen; ela confere e encaminha.</div>
                </div>
              )}
              {proc.etapa === "aguardando_formalizacao" && proc.analista_licitacao && (
                <div className="assinantes">Devolver ao mesmo analista da Licitação: <b>{proc.analista_licitacao}</b> (Doriellen em cópia).</div>
              )}
              {(() => {
                const remetente = perfil.nome;
                const envio = emailParaLicitacao(proc, orcamentos, anexos, cfg, remetente);
                const devol = emailDevolucaoAssinados(proc, orcamentos, anexos, cfg, remetente);
                const mostrarEnvio = ["elaboracao", "ajustes", "analise_licitacao"].includes(proc.etapa);
                const mostrarDevol = ["assinaturas", "aguardando_formalizacao"].includes(proc.etapa);
                if (!mostrarEnvio && !mostrarDevol) return null;
                const faltaCfg = !cfg.email_licitacao;
                return (
                  <div className="botoes-email">
                    {mostrarEnvio && <>
                      <a className="botao" href={linkMailto(envio)}>✉ E-mail à Licitação{proc.rodadas_ajuste > 0 || proc.etapa === "ajustes" ? " (reenvio)" : ""}</a>
                      <button type="button" onClick={() => copiar(envio, "envio")}>{copiado === "envio" ? "Copiado!" : "Copiar texto"}</button>
                    </>}
                    {mostrarDevol && <>
                      <a className="botao" href={linkMailto(devol)}>✉ E-mail de devolução dos assinados</a>
                      <button type="button" onClick={() => copiar(devol, "devol")}>{copiado === "devol" ? "Copiado!" : "Copiar texto"}</button>
                    </>}
                    {(faltaCfg || (mostrarDevol && !proc.email_analista_licitacao)) && (
                      <small className="suave" style={{ width: "100%" }}>
                        {faltaCfg ? "Os e-mails da Licitação, Doriellen e Aline ainda não foram cadastrados (o gestor preenche em Equipe). " : ""}
                        {mostrarDevol && !proc.email_analista_licitacao ? "Preencha o e-mail do analista nos dados do processo para a devolução ir direto a ele." : ""}
                      </small>
                    )}
                  </div>
                );
              })()}
              <div className="linha" style={{ marginTop: 12 }}>
                {proc.etapa === "analise_licitacao" && (
                  <button onClick={() => irPara("ajustes")}>Licitação pediu ajustes</button>
                )}
                <span className="espaco" />
                {proximaEtapa(proc.etapa) && (
                  <button className="primario" onClick={() => irPara(proximaEtapa(proc.etapa)!)}>
                    {proc.etapa === "analise_licitacao" ? "Licitação aprovou: coletar assinaturas"
                      : proc.etapa === "ajustes" ? "Ajustes feitos: reenviar para análise"
                      : proc.etapa === "providencias" ? "Finalizar processo"
                      : `Avançar para ${nomeEtapa(proximaEtapa(proc.etapa)!)}`}
                  </button>
                )}
              </div>
            </section>

            <form className="caixa" onSubmit={salvar}>
              <h2>Dados do processo</h2>
              <div className="grade-form">
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Objeto da contratação</label>
                  <input required value={form.titulo ?? ""} onChange={(e) => campo("titulo", e.target.value)} />
                </div>
                <div>
                  <label>Nº do processo</label>
                  <input value={form.numero ?? ""} onChange={(e) => campo("numero", e.target.value)} />
                </div>
                <div>
                  <label>Modalidade</label>
                  <select value={form.modalidade} onChange={(e) => campo("modalidade", e.target.value)}>
                    {comAtual(listas.modalidades, form.modalidade).map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label>Documento final esperado</label>
                  <select value={form.documento_final ?? ""} onChange={(e) => campo("documento_final", e.target.value || null)}>
                    <option value="">Ainda não definido</option>
                    {comAtual(listas.documentosFinais, form.documento_final).map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Documentos do processo</label>
                  <SeletorDocumentos valor={form.documentos ?? []} aoMudar={(v) => campo("documentos", v)} />
                </div>
                <div>
                  <label>Etapa</label>
                  <select value={form.etapa} onChange={(e) => campo("etapa", e.target.value as Processo["etapa"])}>
                    {ETAPAS.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label>Fornecedor / prestador</label>
                  <input value={form.fornecedor ?? ""} onChange={(e) => campo("fornecedor", e.target.value)} />
                </div>
                <div>
                  <label>Analista da Licitação</label>
                  <input value={form.analista_licitacao ?? ""} onChange={(e) => campo("analista_licitacao", e.target.value)}
                    placeholder="Quem analisou e pediu as assinaturas" />
                </div>
                <div>
                  <label>E-mail do analista da Licitação</label>
                  <input type="email" value={form.email_analista_licitacao ?? ""} onChange={(e) => campo("email_analista_licitacao", e.target.value)}
                    placeholder="Para devolver os assinados a ele" />
                </div>
                <div>
                  <label>Data do orçamento</label>
                  <input type="date" value={form.data_orcamento ?? ""} onChange={(e) => campo("data_orcamento", e.target.value)} />
                </div>
                <div>
                  <label>Envio à Licitação (1º envio)</label>
                  <input type="date" value={form.data_envio_licitacao ?? ""} onChange={(e) => campo("data_envio_licitacao", e.target.value)} />
                </div>
                <div>
                  <label>Aprovação da Licitação</label>
                  <input type="date" value={form.data_aprovacao_licitacao ?? ""} onChange={(e) => campo("data_aprovacao_licitacao", e.target.value)} />
                </div>
                <div>
                  <label>Devolução dos assinados à Licitação</label>
                  <input type="date" value={form.data_devolucao_assinados ?? ""} onChange={(e) => campo("data_devolucao_assinados", e.target.value)} />
                </div>
                <div>
                  <label>Recebimento do contrato / aditivo / OC</label>
                  <input type="date" value={form.data_recebimento_final ?? ""} onChange={(e) => campo("data_recebimento_final", e.target.value)} />
                </div>
                <div>
                  <label>Envio ao prestador</label>
                  <input type="date" value={form.data_envio_prestador ?? ""} onChange={(e) => campo("data_envio_prestador", e.target.value)} />
                </div>
                <div>
                  <label>Prazo de entrega / prestação</label>
                  <input type="date" value={form.prazo_entrega ?? ""} onChange={(e) => campo("prazo_entrega", e.target.value)} />
                </div>
                <div>
                  <label>Orçamento na devolução</label>
                  <select value={form.resultado_revisao ?? ""} onChange={(e) => campo("resultado_revisao", (e.target.value || null) as Processo["resultado_revisao"])}>
                    <option value="">Não revisado</option>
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
              <h2>Checklist do processo</h2>
              <p className="suave" style={{ marginTop: -6 }}>Adicione os itens que você precisa acompanhar. Marque a caixinha quando concluir: a data entra sozinha e pode ser alterada.</p>
              {ETAPAS.filter((e) => itensDaEtapa(e.id, proc.documento_final).length > 0).map((e) => {
                const atual = e.id === proc.etapa;
                return (
                  <div key={e.id} className={`grupo-checklist ${atual ? "atual" : ""}`}>
                    <h3>{e.nome}{atual && <span className="etiqueta" style={{ marginLeft: 8 }}>etapa atual</span>}</h3>
                    {itensDaEtapa(e.id, proc.documento_final).map((i) => (
                      <LinhaChecklist key={i.id} texto={i.texto} chave={`${e.id}.${i.id}`} proc={proc} marcar={marcar} />
                    ))}
                  </div>
                );
              })}
              <div className="grupo-checklist" style={{ borderTop: 0 }}>
                {extras(proc).map((x) => (
                  <LinhaChecklist key={x.id} texto={x.texto} chave={`extra.${x.id}`} proc={proc} marcar={marcar}
                    remover={() => removerExtra(x.id)} />
                ))}
                <form className="linha" style={{ marginTop: 8 }} onSubmit={(ev) => { ev.preventDefault(); adicionarExtra(); }}>
                  <input style={{ flex: 1 }} value={novoItem} onChange={(ev) => setNovoItem(ev.target.value)} placeholder="Novo item do checklist (ex.: Conferir CNPJ do fornecedor)" />
                  <button disabled={!novoItem.trim()}>+ Adicionar</button>
                </form>
              </div>
            </section>

            <section className="caixa">
              <h2>Orçamentos ({orcamentos.length} de {MIN_ORCAMENTOS} fornecedores)</h2>
              <div className="fornecedores-slots">
                {Array.from({ length: Math.max(MIN_ORCAMENTOS, orcamentos.length) }).map((_, i) => (
                  <span key={i} className={`slot ${orcamentos[i] ? "ok" : ""}`}>
                    {orcamentos[i] ? `✔ ${orcamentos[i].fornecedor}` : `Fornecedor ${i + 1}: pendente`}
                  </span>
                ))}
              </div>
              {orcamentos.length < MIN_ORCAMENTOS && proc.modalidade !== "Aditamento" && (
                <div className="aviso">
                  Para a Licitação, reúna orçamentos de pelo menos {MIN_ORCAMENTOS} fornecedores (faltam {MIN_ORCAMENTOS - orcamentos.length}).
                  Veja as regras da pesquisa de preços em <Link href="/normas">Normas e conceitos</Link>.
                </div>
              )}
              {orcamentos.length > 0 && (() => {
                const valores = orcamentos.map((o) => Number(o.valor));
                const menor = orcamentos[valores.indexOf(Math.min(...valores))];
                const media = valores.reduce((a, b) => a + b, 0) / valores.length;
                const vencidos = orcamentos.filter((o) => situacaoOrcamento(o).classe === "vencido").length;
                return <>
                  <div className="resumo-orc">
                    <span>Menor valor: <b>{formatarValor(Number(menor.valor))}</b> ({menor.fornecedor})</span>
                    <span>Média: <b>{formatarValor(media)}</b></span>
                    {valores.length > 1 && <span>Maior: <b>{formatarValor(Math.max(...valores))}</b></span>}
                  </div>
                  {vencidos > 0 && <div className="aviso perigo">{vencidos} orçamento(s) com validade vencida. Peça a atualização antes de devolver à Licitação.</div>}
                  <div className="tabela-rolagem">
                    <table>
                      <thead><tr><th>Fornecedor</th><th>Valor</th><th>Data</th><th>Validade</th><th>Obs.</th><th></th></tr></thead>
                      <tbody>
                        {orcamentos.map((o) => {
                          const sit = situacaoOrcamento(o);
                          return (
                            <tr key={o.id}>
                              <td>{o.fornecedor}{o.id === menor.id && <span className="sit ok" style={{ marginLeft: 6 }}>menor</span>}</td>
                              <td>{formatarValor(Number(o.valor))}</td>
                              <td>{formatarData(o.data_orcamento)}</td>
                              <td><span className={`sit ${sit.classe}`}>{sit.texto}</span></td>
                              <td>{o.observacao ?? ""}</td>
                              <td><button className="perigo" onClick={() => removerOrcamento(o)}>Remover</button></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>;
              })()}
              {orcamentos.length === 0 && <p className="suave">Nenhum orçamento cadastrado. Cadastre cada cotação para ver o menor valor, a média e quando vencem.</p>}
              <form className="grade-form" style={{ marginTop: 12 }} onSubmit={adicionarOrcamento}>
                <div>
                  <label>Novo fornecedor</label>
                  <input required value={novoOrc.fornecedor} onChange={(e) => setNovoOrc({ ...novoOrc, fornecedor: e.target.value })} />
                </div>
                <div>
                  <label>Valor (R$)</label>
                  <input required type="number" step="0.01" min="0" value={novoOrc.valor} onChange={(e) => setNovoOrc({ ...novoOrc, valor: e.target.value })} />
                </div>
                <div>
                  <label>Data do orçamento</label>
                  <input type="date" value={novoOrc.data_orcamento}
                    onChange={(e) => setNovoOrc({ ...novoOrc, data_orcamento: e.target.value, data_validade: e.target.value ? somarDias(e.target.value, 60) : novoOrc.data_validade })} />
                </div>
                <div>
                  <label>Válido até (padrão: 60 dias)</label>
                  <input type="date" value={novoOrc.data_validade} onChange={(e) => setNovoOrc({ ...novoOrc, data_validade: e.target.value })} />
                </div>
                <div style={{ gridColumn: "1 / -1" }} className="linha">
                  <input style={{ flex: 1 }} placeholder="Observação (opcional)" value={novoOrc.observacao} onChange={(e) => setNovoOrc({ ...novoOrc, observacao: e.target.value })} />
                  <button disabled={!novoOrc.fornecedor.trim() || !novoOrc.valor}>+ Novo fornecedor</button>
                </div>
              </form>
            </section>

            <section className="caixa">
              <h2>Anexos ({anexos.length})</h2>
              <div className="linha" style={{ marginBottom: 12 }}>
                <div style={{ minWidth: 180 }}>
                  <label>Tipo do documento</label>
                  <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                    {listas.categoriasAnexo.map((c) => <option key={c}>{c}</option>)}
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

function LinhaChecklist({ texto, chave, proc, marcar, remover }: {
  texto: string;
  chave: string;
  proc: Processo;
  marcar: (chave: string, valor: EstadoItem) => void;
  remover?: () => void;
}) {
  const est = estadoItem(proc, chave);
  const fin = est.status === "finalizado";
  return (
    <div className={`item-checklist ${fin ? "feito" : ""}`}>
      <label className="marcar">
        <input type="checkbox" checked={fin}
          onChange={(ev) => marcar(chave, ev.target.checked
            ? { status: "finalizado", data: new Date().toLocaleDateString("sv-SE") }
            : { status: "pendente", data: null })} />
        <span className="texto">{texto}</span>
        {remover && <button type="button" className="remover-item" title="Remover item" onClick={(ev) => { ev.preventDefault(); remover(); }}>✕</button>}
      </label>
      {fin && <span className="concluido">Concluído</span>}
      <input type="date" title="Data de conclusão (preenchida ao marcar; pode alterar)" value={est.data ?? ""}
        onChange={(ev) => marcar(chave, ev.target.value
          ? { status: "finalizado", data: ev.target.value }
          : { status: fin ? "finalizado" : "pendente", data: null })} />
    </div>
  );
}
