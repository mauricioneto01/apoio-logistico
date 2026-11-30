"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [modo, setModo] = useState<"entrar" | "recuperar">("entrar");
  const [msg, setMsg] = useState("");

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setMsg(""); setEnviando(true);
    if (modo === "entrar") {
      const { error } = await supabase().auth.signInWithPassword({ email, password: senha });
      setEnviando(false);
      if (error) setErro("E-mail ou senha incorretos.");
      else router.replace("/");
    } else {
      const { error } = await supabase().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/nova-senha`,
      });
      setEnviando(false);
      if (error) setErro(error.message);
      else setMsg("Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.");
    }
  }

  return (
    <div className="login">
      <h1>Setor de Apoio</h1>
      <p className="suave">Acompanhamento de processos</p>
      <form onSubmit={entrar}>
        <div>
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {modo === "entrar" && (
          <div>
            <label htmlFor="senha">Senha</label>
            <input id="senha" type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
        )}
        {erro && <div className="erro">{erro}</div>}
        {msg && <div className="aviso">{msg}</div>}
        <button className="primario" disabled={enviando}>
          {modo === "entrar" ? (enviando ? "Entrando..." : "Entrar") : "Enviar link"}
        </button>
        <a href="#" onClick={(e) => { e.preventDefault(); setModo(modo === "entrar" ? "recuperar" : "entrar"); }}>
          {modo === "entrar" ? "Esqueci minha senha / primeiro acesso" : "Voltar para o login"}
        </a>
      </form>
    </div>
  );
}
