import { useState } from "react";
import { nivelAgudeza, SIN_DATO, VALORES_AGUDEZA, VALORES_SIN_GRADO } from "./agudezaVisual";

// Color del valor seleccionado según su grado.
const COLOR_NIVEL = {
  NINGUNA: "bg-green-600 border-green-600 text-white",
  LEVE: "bg-yellow-300 border-yellow-500 text-yellow-900",
  MODERADA: "bg-orange-600 border-orange-600 text-white",
  SEVERA: "bg-red-700 border-red-700 text-white",
};
const COLOR_SIN_DATO = "bg-gray-500 border-gray-500 text-white";
const COLOR_SIN_GRADO = "bg-gray-900 border-gray-900 text-white";
const COLOR_MANUAL = "bg-blue-600 border-blue-600 text-white";

const colorValor = (valor) =>
  VALORES_SIN_GRADO.includes(valor) ? COLOR_SIN_GRADO : COLOR_NIVEL[nivelAgudeza(valor)] ?? COLOR_SIN_DATO;

const LEYENDA = [
  { texto: "Sin dato", color: COLOR_SIN_DATO },
  { texto: "Normal", color: COLOR_NIVEL.NINGUNA },
  { texto: "Leve", color: COLOR_NIVEL.LEVE },
  { texto: "Moderada", color: COLOR_NIVEL.MODERADA },
  { texto: "Severa", color: COLOR_NIVEL.SEVERA },
  { texto: "Ojo ciego / Percibe luz", color: COLOR_SIN_GRADO },
  { texto: "Manual", color: COLOR_MANUAL },
];

export function LeyendaAgudeza() {
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-gray-600">
      {LEYENDA.map(({ texto, color }) => (
        <span key={texto} className="flex items-center gap-1.5">
          <span className={`inline-block w-3 h-3 rounded-sm border ${color}`} />
          {texto}
        </span>
      ))}
    </div>
  );
}

// Fila de un campo de agudeza visual: botones con los valores habituales y, al final, llenado manual.
// `ojo` es la etiqueta visible (O.D. / O.I.); `label` es el nombre completo para lectores de pantalla.
export default function FilaAgudezaVisual({ label, ojo, name, value, onSelect, onEnter }) {
  const esManual = Boolean(value) && !VALORES_AGUDEZA.includes(value);
  // Texto en edición; null = el campo no tiene el foco. Se confirma al salir para que un valor a medio
  // escribir (p. ej. "20/20" camino a "20/200") no marque botones ni recalcule el diagnóstico.
  const [borrador, setBorrador] = useState(null);

  const confirmar = () => {
    const texto = (borrador ?? "").trim();
    setBorrador(null);
    if (texto) onSelect(name, texto);
    else if (esManual) onSelect(name, SIN_DATO);
  };

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 shrink-0 text-center font-bold text-gray-700">{ojo}</span>
      {VALORES_AGUDEZA.map((valor) => {
        const activo = value === valor;
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={activo}
            onClick={() => onSelect(name, valor)}
            className={`flex-1 min-w-[48px] border rounded-md px-1 py-1.5 disabled:cursor-not-allowed disabled:opacity-70 ${activo
              ? `${colorValor(valor)} font-bold`
              : "bg-white border-gray-300 text-gray-600 enabled:hover:bg-gray-100 enabled:hover:border-gray-400"
              }`}
          >
            {valor}
          </button>
        );
      })}
      <input
        name={name}
        value={borrador ?? (esManual ? value : "")}
        placeholder="Otro valor"
        aria-label={`${label}: otro valor`}
        autoComplete="off"
        onFocus={() => setBorrador(esManual ? value : "")}
        onChange={(e) => setBorrador(e.target.value.toUpperCase())}
        onBlur={confirmar}
        onKeyUp={onEnter}
        className={`border rounded-md px-2 py-1.5 w-[110px] ml-2 ${esManual && borrador === null
          ? `${COLOR_MANUAL} font-bold`
          : "bg-white border-dashed border-gray-400"
          }`}
      />
    </div>
  );
}
