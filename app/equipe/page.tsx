"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Topo from "@/components/Topo";
import { supabase } from "@/lib/supabase";
import { useSessao } from "@/lib/useSessao";
import type { Perfil } from "@/lib/tipos";

export default function Equipe() {
  const { perfil, carregando, erro: erroSessao, ehGestora } = useSessao();
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const { data } = await supabase().from("perfis").select("*").order("nome");
    setEquipe((data ?? []) as Perfil[]);
  }, []);
  useEffect(() => { if (perfil) carregar(); }, [perfil, carregar]);

  async function atualizar(id: string, dados: Partial<Perfil>) {
    setErro("");
    const { error } = await supabase().from("perfis").update(dados).eq("id", id);
    if (error) setErro(error.message);
    carregar();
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
          Para cadastrar uma nova pessoa: no Supabase, abra <b>Authentication → Users → Add user → Create new user</b>, informe o e-mail,
          uma senha provisória e marque <b>Auto Confirm User</b>. Ela aparece aqui automaticamente como colaboradora e pode trocar a senha
          em “Esqueci minha senha” na tela de login.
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
      </main>
    </>
  );
}
