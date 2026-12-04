import { supabase } from "./supabase";

/**
 * Avisa o gestor por e-mail que houve andamento. Nunca atrapalha o uso: se falhar, segue em silêncio.
 * O servidor ignora o aviso quando quem fez a alteração é o próprio gestor.
 */
export async function notificar(dados: { processoId?: string; titulo?: string; acao: string }) {
  try {
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/notificar", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(dados),
    });
  } catch {
    /* sem aviso, sem problema */
  }
}
