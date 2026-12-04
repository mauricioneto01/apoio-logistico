import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const URL_PADRAO = "https://qxngisywvjflafjkdihu.supabase.co";
const CHAVE_PUBLICA_PADRAO = "sb_publishable_NXy_yhtjD3UxI8pcLfCcLQ_Xfyj9LZJ";

// Limite simples por pessoa (10 avisos a cada 10 minutos) para ninguém lotar a caixa do gestor.
const historicoEnvios = new Map<string, number[]>();
function dentroDoLimite(uid: string) {
  const agora = Date.now();
  const recentes = (historicoEnvios.get(uid) ?? []).filter((t) => agora - t < 10 * 60_000);
  if (recentes.length >= 10) { historicoEnvios.set(uid, recentes); return false; }
  recentes.push(agora);
  historicoEnvios.set(uid, recentes);
  return true;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ erro: "sem sessão" }, { status: 401 });

  // Tudo é lido com a sessão de quem fez a alteração; as regras de acesso do banco continuam valendo.
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || URL_PADRAO,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || CHAVE_PUBLICA_PADRAO,
    { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } }
  );
  const { data: u } = await db.auth.getUser(token);
  if (!u.user) return NextResponse.json({ erro: "sessão inválida" }, { status: 401 });

  if (!dentroDoLimite(u.user.id)) return NextResponse.json({ enviado: false, motivo: "limite de avisos" }, { status: 429 });

  const corpo = (await req.json().catch(() => ({}))) as { processoId?: string; titulo?: string; acao?: string };
  const acao = String(corpo.acao ?? "").slice(0, 300);
  if (!acao) return NextResponse.json({ erro: "ação vazia" }, { status: 400 });

  const chave = process.env.RESEND_API_KEY;
  if (!chave) return NextResponse.json({ enviado: false, motivo: "RESEND_API_KEY não configurada" });

  const { data: autor } = await db.from("perfis").select("nome, papel").eq("id", u.user.id).maybeSingle();
  if (autor?.papel === "gestora") return NextResponse.json({ enviado: false, motivo: "alteração do próprio gestor" });

  const { data: gestores } = await db.from("perfis").select("email").eq("papel", "gestora").eq("ativo", true);
  const para = (gestores ?? []).map((g) => g.email as string | null).filter((e): e is string => !!e);
  if (!para.length) return NextResponse.json({ enviado: false, motivo: "nenhum gestor com e-mail" });

  let titulo = String(corpo.titulo ?? "").slice(0, 200);
  if (corpo.processoId) {
    const { data: p } = await db.from("processos").select("titulo, numero").eq("id", corpo.processoId).maybeSingle();
    if (p) titulo = `${p.numero ? `${p.numero} · ` : ""}${p.titulo}`;
  }
  const quem = autor?.nome ?? "Um colega";
  const origem = req.headers.get("origin") || `https://${req.headers.get("host")}`;
  const link = corpo.processoId ? `${origem}/processos/${corpo.processoId}` : origem;

  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.NOTIFY_FROM || "Setor de Apoio <onboarding@resend.dev>",
      to: para,
      subject: `Andamento: ${titulo || "processo"}`,
      text: `${quem} fez uma alteração${titulo ? ` no processo "${titulo}"` : ""}:\n\n${acao}\n\nAbrir: ${link}`,
      html: `<p><b>${esc(quem)}</b> fez uma alteração${titulo ? ` no processo <b>${esc(titulo)}</b>` : ""}:</p><p>${esc(acao)}</p><p><a href="${esc(link)}">Abrir no sistema</a></p>`,
    }),
  });
  if (!resp.ok) return NextResponse.json({ enviado: false, motivo: `Resend ${resp.status}` }, { status: 502 });
  return NextResponse.json({ enviado: true });
}
