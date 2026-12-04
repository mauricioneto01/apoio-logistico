"use client";
import { DOCUMENTOS, assinantes } from "@/lib/tipos";

export default function SeletorDocumentos({ valor, aoMudar }: { valor: string[]; aoMudar: (v: string[]) => void }) {
  return (
    <div className="opcoes">
      {DOCUMENTOS.map((d) => (
        <label key={d} className="opcao">
          <input
            type="checkbox"
            checked={valor.includes(d)}
            onChange={(e) => aoMudar(e.target.checked ? [...valor, d] : valor.filter((x) => x !== d))}
          />
          <span>{d}<small> · assinam {assinantes(d)}</small></span>
        </label>
      ))}
    </div>
  );
}
