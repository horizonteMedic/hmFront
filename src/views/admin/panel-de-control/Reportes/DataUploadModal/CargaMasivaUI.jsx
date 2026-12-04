import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { TEXTO_ADAPTATIVO } from '../ReporteUI';

// Piezas visuales compartidas por la carga masiva y su historial.

export const ModalCarga = ({ titulo, onClose, acciones, children, ancho = 'max-w-[900px]' }) => (
  <div className={`fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-2 text-gray-800 sm:p-4 ${TEXTO_ADAPTATIVO}`}>
    <div className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-lg bg-white shadow-xl ${ancho}`}>
      <div className="flex items-center justify-between gap-3 bg-primario px-4 py-2.5 text-white">
        <h1 className="text-[1.15em] font-semibold">{titulo}</h1>
        <div className="flex items-center gap-2">
          {acciones}
          <button type="button" onClick={onClose} title="Cerrar" aria-label="Cerrar" className="rounded px-2 py-1 text-[1.2em] hover:bg-white/10">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
    </div>
  </div>
);

export const Pill = ({ estado }) =>
  estado ? <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[0.9em] font-semibold ${estado.clase}`}>{estado.label}</span> : '—';

export const Barra = ({ titulo, porcentaje, detalle }) => (
  <div>
    <div className="mb-1 flex justify-between gap-2 font-semibold">
      <span>{titulo}</span>
      <span className="text-gray-500">{detalle}</span>
    </div>
    <div
      className="h-2.5 overflow-hidden rounded-full bg-gray-200"
      role="progressbar"
      aria-label={titulo}
      aria-valuenow={porcentaje}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ${porcentaje >= 100 ? 'bg-green-600' : 'bg-[#fc6b03]'}`}
        style={{ width: `${porcentaje}%` }}
      />
    </div>
  </div>
);

export const Contadores = ({ lote }) => (
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {[
      ['Exitosos', lote?.exitosos, 'text-green-600'],
      ['Creados', lote?.creados, 'text-blue-600'],
      ['Actualizados', lote?.actualizados, 'text-sky-600'],
      ['Fallidos', lote?.fallidos, 'text-red-600'],
    ].map(([etiqueta, valor, color]) => (
      <div key={etiqueta} className="rounded border bg-primarioClaro px-3 py-2 text-center">
        <p className={`text-[1.6em] font-bold tabular-nums ${color}`}>{valor ?? 0}</p>
        <p className="text-gray-600">{etiqueta}</p>
      </div>
    ))}
  </div>
);

// columnas: [{ titulo, render(fila), clase }]
export const Tabla = ({ columnas, filas, vacio = 'Sin registros', onFila, alto = 'max-h-[40vh]' }) => (
  <div className={`overflow-auto rounded-lg border border-gray-300 ${alto}`}>
    <table className="w-full border-collapse">
      <thead className="sticky top-0 bg-primario text-white">
        <tr>
          {columnas.map((c) => <th key={c.titulo} className="border px-3 py-1.5 text-left font-semibold">{c.titulo}</th>)}
        </tr>
      </thead>
      <tbody>
        {filas.length === 0 ? (
          <tr><td colSpan={columnas.length} className="py-5 text-center text-gray-500">{vacio}</td></tr>
        ) : (
          filas.map((fila, index) => (
            <tr
              key={fila.id ?? fila.loteId ?? index}
              onClick={onFila ? () => onFila(fila) : undefined}
              className={`odd:bg-white even:bg-gray-50 ${onFila ? 'cursor-pointer hover:!bg-blue-50' : ''}`}
            >
              {columnas.map((c) => <td key={c.titulo} className={`border px-3 py-1.5 ${c.clase ?? ''}`}>{c.render(fila)}</td>)}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

export const COLUMNAS_ERROR = [
  { titulo: 'Archivo', clase: 'break-all', render: (e) => e.nombreArchivo },
  { titulo: 'Motivo', render: (e) => e.mensajeError || e.descripcionError || e.codigoError },
];
