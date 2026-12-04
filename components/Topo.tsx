"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Perfil } from "@/lib/tipos";

export default function Topo({ perfil }: { perfil: Perfil | null }) {
  const caminho = usePathname();
  const gestora = perfil?.papel === "gestora";
  const link = (href: string, texto: string) => (
    <Link href={href} className={caminho === href ? "ativo" : ""}>{texto}</Link>
  );
  return (
    <header className="topo">
      <span className="marca">Setor de Apoio</span>
      <nav>
        {link("/", gestora ? "Quadro geral" : "Meus processos")}
        {link("/contratos", "Contratos")}
        {link("/normas", "Normas")}
        {link("/importar", "Importar")}
        {gestora && link("/painel", "Painel do gestor")}
        {gestora && link("/equipe", "Equipe")}
      </nav>
      {perfil && (
        <div className="usuario">
          <span className="avatar" aria-hidden="true">{perfil.nome.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</span>
          <span>{perfil.nome}</span>
          <button onClick={() => supabase().auth.signOut()}>Sair</button>
        </div>
      )}
    </header>
  );
}
