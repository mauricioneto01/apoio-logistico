import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Projeto Supabase "Projeto de mauricioneto01". A chave publicável é feita para ficar no navegador;
// a segurança dos dados vem das regras de acesso (RLS) do banco.
const URL_PADRAO = "https://qxngisywvjflafjkdihu.supabase.co";
const CHAVE_PUBLICA_PADRAO = "sb_publishable_NXy_yhtjD3UxI8pcLfCcLQ_Xfyj9LZJ";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || URL_PADRAO,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || CHAVE_PUBLICA_PADRAO
    );
  }
  return client;
}
