"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

/** Só e-mails institucionais podem criar conta (a mesma regra existe no banco). */
const DOMINIO = "@creci-sc.gov.br";

type Modo = "entrar" | "cadastrar" | "recuperar";

export default function Login() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  function trocar(m: Modo) {
    setModo(m); setErro(""); setMsg("");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setMsg("");
    const em = email.trim().toLowerCase();

    if (modo === "cadastrar") {
      if (!em.endsWith(DOMINIO)) return setErro(`Use o seu e-mail institucional (${DOMINIO}).`);
      if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
      if (senha !== senha2) return setErro("As senhas não conferem.");
    }

    setEnviando(true);
    if (modo === "entrar") {
      const { error } = await supabase().auth.signInWithPassword({ email: em, password: senha });
      setEnviando(false);
      if (!error) return router.replace("/");
      setErro(error.message.toLowerCase().includes("not confirmed")
        ? "Seu e-mail ainda não foi confirmado. Abra o link que enviamos para a sua caixa de entrada."
        : "E-mail ou senha incorretos.");
    } else if (modo === "cadastrar") {
      const { data, error } = await supabase().auth.signUp({
        email: em,
        password: senha,
        options: { data: { nome: nome.trim() }, emailRedirectTo: window.location.origin },
      });
      setEnviando(false);
      if (error) {
        const m = error.message.toLowerCase();
        return setErro(m.includes("registered") ? "Este e-mail já tem cadastro. Use “Entrar” ou “Esqueci minha senha”."
          : m.includes("database error") ? `Cadastro permitido apenas para e-mails ${DOMINIO}.`
          : error.message);
      }
      if (data.session) return router.replace("/");
      setMsg("Cadastro feito! Enviamos um e-mail de confirmação. Clique no link do e-mail e depois entre com seu e-mail e senha.");
      setModo("entrar");
    } else {
      const { error } = await supabase().auth.resetPasswordForEmail(em, {
        redirectTo: `${window.location.origin}/nova-senha`,
      });
      setEnviando(false);
      if (error) setErro(error.message);
      else setMsg("Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.");
    }
  }

  const titulo = modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Primeiro acesso" : "Recuperar senha";
  const botao = modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Criar minha conta" : "Enviar link";

  return (
    <div className="login">
      <h1>Setor de Apoio</h1>
      <p className="suave">Acompanhamento de processos · {titulo}</p>
      <form onSubmit={enviar}>
        {modo === "cadastrar" && (
          <div>
            <label htmlFor="nome">Seu nome</label>
            <input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
        )}
        <div>
          <label htmlFor="email">E-mail{modo === "cadastrar" ? " institucional" : ""}</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder={`nome${DOMINIO}`} />
        </div>
        {modo !== "recuperar" && (
          <div>
            <label htmlFor="senha">{modo === "cadastrar" ? "Crie uma senha (mínimo 8 caracteres)" : "Senha"}</label>
            <input id="senha" type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
        )}
        {modo === "cadastrar" && (
          <div>
            <label htmlFor="senha2">Repita a senha</label>
            <input id="senha2" type="password" required value={senha2} onChange={(e) => setSenha2(e.target.value)} />
          </div>
        )}
        {erro && <div className="erro">{erro}</div>}
        {msg && <div className="aviso">{msg}</div>}
        <button className="primario" disabled={enviando}>{enviando ? "Aguarde..." : botao}</button>
        <div className="linha" style={{ justifyContent: "space-between" }}>
          {modo !== "entrar" && <a href="#" onClick={(e) => { e.preventDefault(); trocar("entrar"); }}>Voltar para o login</a>}
          {modo === "entrar" && <a href="#" onClick={(e) => { e.preventDefault(); trocar("cadastrar"); }}>Primeiro acesso? Criar conta</a>}
          {modo === "entrar" && <a href="#" onClick={(e) => { e.preventDefault(); trocar("recuperar"); }}>Esqueci minha senha</a>}
        </div>
      </form>
    </div>
  );
}
