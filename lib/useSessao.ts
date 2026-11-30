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

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data } = await supabase().auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }
      const { data: p } = await supabase()
        .from("perfis")
        .select("*")
        .eq("id", data.user.id)
        .single();
      if (ativo) {
        setPerfil(p as Perfil);
        setCarregando(false);
      }
    })();
    const { data: sub } = supabase().auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") router.replace("/login");
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return { perfil, carregando, ehGestora: perfil?.papel === "gestora" };
}
