"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function NovaSenha() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setErro("Use pelo menos 8 caracteres.");
    const { error } = await supabase().auth.updateUser({ password: senha });
    if (error) setErro("Não foi possível salvar. Abra de novo o link recebido por e-mail.");
    else router.replace("/");
  }

  return (
    <div className="login">
      <h1>Criar nova senha</h1>
      <form onSubmit={salvar}>
        <div>
          <label htmlFor="senha">Nova senha</label>
          <input id="senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </div>
        {erro && <div className="erro">{erro}</div>}
        <button className="primario">Salvar senha</button>
      </form>
    </div>
  );
}
