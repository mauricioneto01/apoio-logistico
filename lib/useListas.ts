"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { CATEGORIAS_ANEXO, DOCUMENTOS_FINAIS, MODALIDADES } from "./tipos";

export const CHAVES_LISTAS = {
  modalidades: "lista_modalidades",
  documentosFinais: "lista_documentos_finais",
  categoriasAnexo: "lista_categorias_anexo",
} as const;

export const PADROES_LISTAS: Record<string, string[]> = {
  [CHAVES_LISTAS.modalidades]: MODALIDADES,
  [CHAVES_LISTAS.documentosFinais]: DOCUMENTOS_FINAIS,
  [CHAVES_LISTAS.categoriasAnexo]: CATEGORIAS_ANEXO,
};

export const linhasDe = (txt: string | undefined) =>
  (txt ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

/** Listas de opções do sistema. O gestor pode incluir novas em Equipe; sem nada cadastrado, vale o padrão. */
export function useListas() {
  const [cfg, setCfg] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase().from("configuracoes").select("*").then(({ data }) =>
      setCfg(Object.fromEntries(((data ?? []) as { chave: string; valor: string | null }[]).map((x) => [x.chave, x.valor ?? ""])))
    );
  }, []);
  const lista = (chave: string) => {
    const l = linhasDe(cfg[chave]);
    return l.length ? l : PADROES_LISTAS[chave];
  };
  return {
    modalidades: lista(CHAVES_LISTAS.modalidades),
    documentosFinais: lista(CHAVES_LISTAS.documentosFinais),
    categoriasAnexo: lista(CHAVES_LISTAS.categoriasAnexo),
  };
}

/** Garante que o valor já gravado apareça no select mesmo que tenha saído da lista. */
export const comAtual = (lista: string[], atual: string | null | undefined) =>
  atual && !lista.includes(atual) ? [...lista, atual] : lista;
