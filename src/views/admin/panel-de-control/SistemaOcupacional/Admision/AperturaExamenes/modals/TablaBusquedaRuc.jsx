import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faTimes } from "@fortawesome/free-solid-svg-icons";
import TextoResaltado from "../../../../../../components/reusableComponents/TextoResaltado";

/**
 * Buscador (por RUC o razón social) + tabla de los modales de Empresa y Contrata.
 * La coincidencia con lo buscado se muestra en negrita.
 *
 * @param {Array}    lista          Filas ya filtradas.
 * @param {Function} getRuc         fila => RUC
 * @param {Function} getRazon       fila => razón social
 * @param {Function} getDireccion   fila => dirección
 * @param {string}   busqueda       Texto del buscador.
 * @param {Function} onBuscar       (evento) => void, al escribir.
 * @param {Function} onEnter        (evento) => void, al presionar una tecla en el buscador.
 * @param {Function} onLimpiar      () => void, al borrar la búsqueda.
 * @param {Function} onClickFila    fila => void (click izquierdo: llena los datos).
 * @param {Function} onEnviarFila   fila => void (click derecho: envía al registro).
 */
export default function TablaBusquedaRuc({
  lista,
  getRuc,
  getRazon,
  getDireccion,
  busqueda,
  onBuscar,
  onEnter,
  onLimpiar,
  onClickFila,
  onEnviarFila,
}) {
  const filas = Array.isArray(lista) ? lista : [];
  const MARCA = "rounded bg-amber-100 px-0.5 font-bold text-primario";

  return (
    <div className="mt-5 space-y-2">
      <div className="relative">
        <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-primario/70" />
        <input
          type="text"
          className="w-full rounded-lg border border-gray-300 bg-gray-50 py-2 pl-9 pr-9 outline-none transition focus:border-primario focus:bg-white focus:ring-2 focus:ring-primario/15"
          placeholder="Buscar por RUC o razón social..."
          value={busqueda}
          onChange={onBuscar}
          onKeyDown={onEnter}
        />
        {busqueda && (
          <button
            type="button"
            title="Limpiar búsqueda"
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-200 hover:text-red-500"
            onClick={onLimpiar}
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          <span className="font-semibold text-primario">Click izquierdo:</span> llena los datos ·{" "}
          <span className="font-semibold text-emerald-700">Click derecho:</span> envía al registro
        </span>
        <span className="rounded-full bg-primario px-2 py-0.5 font-semibold text-white">
          {filas.length} resultado{filas.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-primario/25 shadow-sm">
        <div className="max-h-[260px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-primario text-xs uppercase tracking-wide text-white">
              <tr>
                <th className="w-[130px] px-3 py-2 text-left font-semibold">RUC</th>
                <th className="px-3 py-2 text-left font-semibold">Razón social</th>
                <th className="px-3 py-2 text-left font-semibold">Dirección</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filas.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-gray-400">
                    Sin resultados
                  </td>
                </tr>
              ) : (
                filas.map((fila, index) => (
                  <tr
                    key={`${getRuc(fila)}-${index}`}
                    onClick={() => onClickFila(fila)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onEnviarFila(fila);
                    }}
                    className="cursor-pointer text-gray-700 transition-colors odd:bg-white even:bg-slate-50 hover:bg-primarioClaro"
                  >
                    <td className="whitespace-nowrap px-3 py-1.5 font-mono font-medium text-primario">
                      <TextoResaltado texto={getRuc(fila)} buscado={busqueda} className={MARCA} />
                    </td>
                    <td className="px-3 py-1.5">
                      <TextoResaltado texto={getRazon(fila)} buscado={busqueda} className={MARCA} />
                    </td>
                    <td className="px-3 py-1.5 text-xs text-gray-500">{getDireccion(fila)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
