"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import type { Perfil } from "@/lib/tipos";

const CAMPOS_EMAIL: [string, string][] = [
  ["email_licitacao", "E-mail da Licitação"],
  ["email_doriellen", "E-mail da Doriellen"],
  ["email_aline", "E-mail da Aline"],
  ["email_jordani", "E-mail do(a) Jordani"],
];

export default function Equipe() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");
  const [cfg, setCfg] = useState<Record<string, string>>({});
  const [msgCfg, setMsgCfg] = useState("");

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

  if (erroSessao) return <><Topo perfil={null} /><main><div className="aviso">{erroSessao}</div></main></>;
  if (carregando || !perfil) return <><Topo perfil={null} /><main className="suave">Carregando...</main></>;
  if (!ehGestora) return <><Topo perfil={perfil} /><main><p>Esta página é só para a gestora do setor.</p><Link href="/">Voltar</Link></main></>;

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
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Ativo</th></tr></thead>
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
                      <option value="gestora">Gestora: vê todos</option>
                    </select>
                  </td>
                  <td>
                    <input type="checkbox" style={{ width: "auto" }} checked={p.ativo} disabled={p.id === perfil.id}
                      onChange={(e) => atualizar(p.id, { ativo: e.target.checked })} />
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
      </main>
    </>
  );
}
