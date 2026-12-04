"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabase";
import type { Perfil } from "./tipos";

/** Garante que há alguém logado e devolve o perfil (nome e papel). */
export function useSessao() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data } = await supabase().auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }
      const { data: p, error } = await supabase()
        .from("perfis")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!ativo) return;
      if (error || !p) {
        setErro(
          error
            ? `Não foi possível carregar seu perfil: ${error.message}`
            : `Seu usuário (${data.user.email}) entrou, mas não tem perfil cadastrado no sistema. Peça à gestora para cadastrar.`
        );
      } else if ((p as Perfil).ativo === false) {
        setErro("Cadastro recebido. Seu acesso ainda precisa ser liberado pelo gestor do setor. Quando for liberado, é só entrar de novo.");
      } else {
        setPerfil(p as Perfil);
      }
      setCarregando(false);
    })();
    const { data: sub } = supabase().auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") router.replace("/login");
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return { perfil, carregando: carregando || (!perfil && !erro), erro, ehGestora: perfil?.papel === "gestora" };
}
