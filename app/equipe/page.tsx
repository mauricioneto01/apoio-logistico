"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import type { Perfil } from "@/lib/tipos";
import { CHAVES_LISTAS, PADROES_LISTAS, linhasDe } from "@/lib/useListas";

const CAMPOS_EMAIL: [string, string][] = [
  ["email_licitacao", "E-mail da Licitação"],
  ["email_doriellen", "E-mail da Doriellen"],
  ["email_aline", "E-mail da Aline"],
  ["email_jordani", "E-mail do Jordani"],
];

const CAMPOS_LISTA: [string, string, string][] = [
  [CHAVES_LISTAS.documentosFinais, "Documento final esperado", "Ex.: Contrato, Termo Aditivo, Ordem de Compra"],
  [CHAVES_LISTAS.modalidades, "Modalidade do processo", "Ex.: Nova contratação, Renovação, Aditamento"],
  [CHAVES_LISTAS.categoriasAnexo, "Tipo de anexo", "Ex.: ETP, FD, Orçamento, Contrato"],
];

export default function Equipe() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [cfg, setCfg] = useState<Record<string, string>>({});
  const [msgCfg, setMsgCfg] = useState("");
  const [msgListas, setMsgListas] = useState("");

  const carregar = useCallback(async () => {
    const [{ data }, c] = await Promise.all([
      supabase().from("perfis").select("*").order("nome"),
      supabase().from("configuracoes").select("*"),
    ]);
    setEquipe((data ?? []) as Perfil[]);
    setCfg(Object.fromEntries(((c.data ?? []) as { chave: string; valor: string | null }[]).map((x) => [x.chave, x.valor ?? ""])));
  }, []);
  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  async function atualizar(id: string, dados: Partial<Perfil>) {
    setErro("");
    const { error } = await supabase().from("perfis").update(dados).eq("id", id);
    if (error) setErro(error.message);
    carregar();
  }

  async function salvarCfg(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(""); setMsgCfg("");
    const linhas = CAMPOS_EMAIL.map(([chave]) => ({ chave, valor: (cfg[chave] ?? "").trim() || null }));
    const { error } = await supabase().from("configuracoes").upsert(linhas);
    if (error) return setErro(error.message);
    setMsgCfg("E-mails salvos.");
  }

  async function salvarListas(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(""); setMsgListas("");
    const linhas = CAMPOS_LISTA.map(([chave]) => ({ chave, valor: linhasDe(cfg[chave]).join("\n") || null }));
    const { error } = await supabase().from("configuracoes").upsert(linhas);
    if (error) return setErro(error.message);
    setMsgListas("Listas salvas. Já valem para todos.");
  }

  const textoLista = (chave: string) => (cfg[chave] !== undefined && cfg[chave] !== "" ? cfg[chave] : PADROES_LISTAS[chave].join("\n"));

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;
  if (!ehGestora) return <><Topo perfil={perfil} /><main><p>Esta página é só para o gestor do setor.</p><Link href="/">Voltar</Link></main></>;

  return (
    <>
      <Topo perfil={perfil} />
      <main>
        <h1>Equipe</h1>
        <div className="aviso">
          Cada colega cria a própria conta na tela de entrada, em <b>Primeiro acesso</b>, com o e-mail @creci-sc.gov.br.
          A pessoa aparece aqui como colaboradora e vê só os próprios processos.
        </div>
        {erro && <div className="erro">{erro}</div>}
        {equipe.some((p) => !p.ativo) && (
          <div className="aviso perigo">
            <b>Aguardando aprovação:</b> {equipe.filter((p) => !p.ativo).map((p) => `${p.nome} (${p.email})`).join("; ")}.
            Confira se a pessoa é mesmo do setor e clique em <b>Aprovar</b> na linha dela. Se não reconhecer, deixe sem aprovar.
          </div>
        )}
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Acesso liberado</th></tr></thead>
            <tbody>
              {equipe.map((p) => (
                <tr key={p.id}>
                  <td>
                    <input defaultValue={p.nome} onBlur={(e) => e.target.value !== p.nome && atualizar(p.id, { nome: e.target.value })} />
                  </td>
                  <td>{p.email}</td>
                  <td>
                    <select value={p.papel} disabled={p.id === perfil.id} onChange={(e) => atualizar(p.id, { papel: e.target.value as Perfil["papel"] })}>
                      <option value="colaborador">Colaborador(a): vê só os próprios processos</option>
                      <option value="gestora">Gestor(a): vê todos</option>
                    </select>
                  </td>
                  <td>
                    {p.ativo ? (
                      <input type="checkbox" style={{ width: "auto" }} checked disabled={p.id === perfil.id}
                        title="Desmarque para bloquear o acesso desta pessoa"
                        onChange={(e) => atualizar(p.id, { ativo: e.target.checked })} />
                    ) : (
                      <button className="primario" onClick={() => atualizar(p.id, { ativo: true })}>Aprovar</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form className="caixa" style={{ marginTop: 20 }} onSubmit={salvarCfg}>
          <h2>E-mails usados nos textos prontos</h2>
          <p className="suave" style={{ marginTop: -6 }}>Usados nos botões de e-mail dos processos: envio à Licitação (Doriellen e Aline em cópia) e devolução dos assinados (Doriellen em cópia).</p>
          <div className="grade-form">
            {CAMPOS_EMAIL.map(([chave, rotulo]) => (
              <div key={chave}>
                <label>{rotulo}</label>
                <input type="email" value={cfg[chave] ?? ""} onChange={(e) => setCfg({ ...cfg, [chave]: e.target.value })} />
              </div>
            ))}
          </div>
          <div className="linha" style={{ marginTop: 12 }}>
            {msgCfg && <span className="suave">{msgCfg}</span>}
            <span className="espaco" />
            <button className="primario">Salvar e-mails</button>
          </div>
        </form>

        <form className="caixa" style={{ marginTop: 20 }} onSubmit={salvarListas}>
          <h2>Listas de opções</h2>
          <p className="suave" style={{ marginTop: -6 }}>
            Escreva uma opção por linha para incluir, mudar ou tirar opções que aparecem nos processos. Processos antigos continuam com o que já tinham.
          </p>
          <div className="grade-form">
            {CAMPOS_LISTA.map(([chave, rotulo, dica]) => (
              <div key={chave}>
                <label>{rotulo}</label>
                <textarea rows={6} value={textoLista(chave)} onChange={(e) => setCfg({ ...cfg, [chave]: e.target.value })} placeholder={dica} />
              </div>
            ))}
          </div>
          <div className="linha" style={{ marginTop: 12 }}>
            {msgListas && <span className="suave">{msgListas}</span>}
            <span className="espaco" />
            <button className="primario">Salvar listas</button>
          </div>
        </form>
      </main>
    </>
  );
}
