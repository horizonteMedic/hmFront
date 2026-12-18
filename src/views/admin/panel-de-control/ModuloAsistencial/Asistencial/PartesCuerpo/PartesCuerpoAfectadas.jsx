import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faXmark } from "@fortawesome/free-solid-svg-icons";
import { REGIONES_CUERPO, SILUETA, SUGERENCIAS_PARTES, normalizarParte } from "./partesCuerpo";

// Una forma de la silueta (ver SILUETA).
function FormaSilueta({ forma, ...props }) {
  if (forma.tipo === "ellipse") return <ellipse cx={forma.cx} cy={forma.cy} rx={forma.rx} ry={forma.ry} {...props} />;
  if (forma.tipo === "rect") return <rect x={forma.x} y={forma.y} width={forma.width} height={forma.height} rx={forma.rx} {...props} />;
  return <path d={forma.d} {...props} />;
}

// Figura del cuerpo en vista frontal. Cada región se marca o desmarca con clic (o Enter / Espacio con el teclado).
// Debajo va la silueta con un borde grueso: las regiones (recortadas por la silueta) tapan el interior y solo queda a la
// vista el contorno exterior; entre regiones las separa su propio borde blanco.
function FiguraCuerpo({ seleccionadas, onToggle, disabled, onHover }) {
  const idRecorte = `silueta-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 200 385"
      className="w-full max-w-[200px] h-auto mx-auto select-none drop-shadow-sm"
      role="group"
      aria-label="Figura del cuerpo: marque las partes afectadas"
    >
      <defs>
        <clipPath id={idRecorte}>
          {SILUETA.map((forma, i) => (
            <FormaSilueta key={i} forma={forma} />
          ))}
        </clipPath>
      </defs>

      <g className="fill-slate-400 stroke-slate-400" strokeWidth={3} strokeLinejoin="round">
        {SILUETA.map((forma, i) => (
          <FormaSilueta key={i} forma={forma} />
        ))}
      </g>

      <g clipPath={`url(#${idRecorte})`}>
        {REGIONES_CUERPO.map(({ nombre, puntos }) => {
          const marcada = seleccionadas.has(nombre);
          const alternar = () => !disabled && onToggle(nombre);
          return (
            <g
              key={nombre}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-pressed={marcada}
              aria-label={nombre}
              aria-disabled={disabled}
              onClick={alternar}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  alternar();
                }
              }}
              onMouseEnter={() => onHover(nombre)}
              onMouseLeave={() => onHover("")}
              onFocus={() => onHover(nombre)}
              onBlur={() => onHover("")}
              className={`outline-none group ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
            >
              <title>{nombre}</title>
              <polygon
                points={puntos}
                stroke="white"
                strokeWidth={1.6}
                strokeLinejoin="round"
                className={`transition-colors duration-150 ${
                  marcada
                    ? "fill-red-500"
                    : disabled
                      ? "fill-slate-100"
                      : "fill-slate-200 group-hover:fill-red-200 group-focus-visible:fill-red-300"
                }`}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

const MAX_SUGERENCIAS = 50;

// Sugerencias que contienen TODAS las palabras escritas (sin importar tildes ni mayúsculas), sin las ya elegidas.
const filtrarSugerencias = (texto, yaElegidas) => {
  const palabras = normalizarParte(texto).split(" ").filter(Boolean);
  return SUGERENCIAS_PARTES.filter((p) => !yaElegidas.has(p) && palabras.every((palabra) => p.includes(palabra))).slice(
    0,
    MAX_SUGERENCIAS
  );
};

// Buscador para agregar una parte que no está en la figura: mientras se escribe recomienda partes en una lista con
// scroll (flechas para moverse, Enter para elegir, Esc para cerrar). Si lo escrito no está entre las sugerencias se
// puede agregar igual (última opción «Agregar …», o el botón +; si no hay recomendaciones, Enter lo agrega).
function BuscadorParte({ yaElegidas, onAgregar, disabled }) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const listaRef = useRef(null);

  const escrito = normalizarParte(texto);
  const sugerencias = filtrarSugerencias(texto, yaElegidas);
  // Opción para agregar tal cual lo escrito, si no coincide exacto con una sugerencia ni ya está elegido.
  const opcionLibre = escrito && !sugerencias.includes(escrito) && !yaElegidas.has(escrito) ? escrito : null;
  // Primero las recomendaciones (Enter elige la marcada) y al final «Agregar …», para no agregar una palabra a medio escribir.
  const opciones = [...sugerencias.map((valor) => ({ valor })), ...(opcionLibre ? [{ valor: opcionLibre, libre: true }] : [])];
  const mostrarLista = abierto && !disabled && opciones.length > 0;

  // La opción activa (con el teclado) siempre a la vista dentro del scroll.
  useEffect(() => {
    listaRef.current?.querySelector(`[data-indice="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const elegir = (valor) => {
    if (!valor) return;
    onAgregar(valor);
    setTexto("");
    setActivo(0);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAbierto(true);
      setActivo((i) => Math.min(i + 1, opciones.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      elegir(mostrarLista ? opciones[activo]?.valor : escrito);
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  };

  return (
    <div className="flex gap-2">
      <div className="relative flex-1 min-w-0">
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-label="Agregar otra parte"
          aria-expanded={mostrarLista}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={mostrarLista ? `${id}-op-${activo}` : undefined}
          autoComplete="off"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value.toUpperCase());
            setAbierto(true);
            setActivo(0);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={onKeyDown}
          disabled={disabled}
          placeholder="Buscar: dedo, muñeca, espalda, ojo…"
          className="w-full border border-gray-300 rounded px-3 py-1.5 uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-400 disabled:bg-gray-100"
        />
        {mostrarLista && (
          <ul
            id={`${id}-lista`}
            ref={listaRef}
            role="listbox"
            className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg"
          >
            {opciones.map(({ valor, libre }, i) => (
              <li
                key={`${libre ? "libre" : "sug"}-${valor}`}
                id={`${id}-op-${i}`}
                data-indice={i}
                role="option"
                aria-selected={i === activo}
                // mousedown (no click) para que el input no pierda el foco antes de elegir
                onMouseDown={(e) => {
                  e.preventDefault();
                  elegir(valor);
                }}
                onMouseEnter={() => setActivo(i)}
                className={`px-3 py-1.5 text-sm cursor-pointer ${i === activo ? "bg-red-50 text-red-800" : "text-gray-700"}`}
              >
                {libre ? (
                  <span>
                    <FontAwesomeIcon icon={faPlus} className="mr-2 text-red-600" />
                    Agregar «<strong>{valor}</strong>»
                  </span>
                ) : (
                  valor
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={() => elegir(escrito)}
        disabled={disabled || !escrito}
        title="Agregar parte"
        aria-label="Agregar parte"
        className="px-3 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 disabled:hover:bg-red-600 transition-all active:scale-95"
      >
        <FontAwesomeIcon icon={faPlus} />
      </button>
    </div>
  );
}

/**
 * Partes del cuerpo afectadas (campo `partesCuerpoAfectadas`: lista de textos en mayúsculas, p. ej. ["MANO DERECHA"]).
 * Se marcan y desmarcan en la figura, o se agregan a mano (con sugerencias) las que la figura no tiene; cada una se
 * quita con su ✕. `value` es la lista actual y `onChange` recibe la lista completa nueva.
 */
export default function PartesCuerpoAfectadas({ value = [], onChange, disabled = false }) {
  const [enFoco, setEnFoco] = useState("");

  const lista = Array.isArray(value) ? value : [];
  const seleccionadas = new Set(lista);

  const alternar = (parte) =>
    onChange(seleccionadas.has(parte) ? lista.filter((p) => p !== parte) : [...lista, parte]);

  const quitar = (parte) => onChange(lista.filter((p) => p !== parte));

  const agregar = (parte) => {
    if (!seleccionadas.has(parte)) onChange([...lista, parte]);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
      <div className="flex flex-col items-center">
        <div className="flex justify-between w-full max-w-[190px] text-xs font-semibold text-gray-500 uppercase px-2 mb-1">
          <span>Derecha</span>
          <span>Izquierda</span>
        </div>
        <FiguraCuerpo seleccionadas={seleccionadas} onToggle={alternar} disabled={disabled} onHover={setEnFoco} />
        <p className="h-5 mt-1 text-sm font-medium text-gray-600" aria-live="polite">
          {enFoco || (disabled ? "" : "Haga clic en una parte para marcarla")}
        </p>
      </div>

      <div className="flex flex-col gap-3 min-w-0">
        <div>
          <p className="font-semibold text-gray-700 mb-2">Seleccionadas ({lista.length})</p>
          {lista.length ? (
            <ul className="flex flex-wrap gap-2">
              {lista.map((parte) => (
                <li
                  key={parte}
                  className="flex items-center gap-1 pl-3 pr-1 py-1 rounded-full border border-red-300 bg-red-50 text-red-800 text-sm font-semibold"
                >
                  {parte}
                  <button
                    type="button"
                    onClick={() => quitar(parte)}
                    disabled={disabled}
                    title={`Quitar ${parte}`}
                    aria-label={`Quitar ${parte}`}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-red-700 hover:bg-red-200 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                  >
                    <FontAwesomeIcon icon={faXmark} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500 italic">Ninguna parte marcada todavía.</p>
          )}
        </div>

        <div>
          <p className="font-semibold text-gray-700 mb-1">Agregar otra parte</p>
          <BuscadorParte yaElegidas={seleccionadas} onAgregar={agregar} disabled={disabled} />
          <p className="text-xs text-gray-500 mt-1">
            Para lo que no está en la figura. Escriba y elija una de las recomendaciones, o agregue lo escrito con Enter.
          </p>
        </div>
      </div>
    </div>
  );
}
