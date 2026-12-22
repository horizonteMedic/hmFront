import { Loading } from '../../../../components/Loading';
import { Barra, COLUMNAS_ERROR, Contadores, Tabla } from './CargaMasivaUI';
import { unirErrores } from './cargaMasivaUtils';

const MENSAJES_CARGA = {
  enviando: 'Enviando archivos…',
  procesando: 'Procesando en el servidor…',
};

// Avance de la carga en curso y resultado final.
const ProgresoCarga = ({ fase, compresion, lote, total, enviados, rechazos, noEnviados, aviso, generandoPDF }) => {
  const terminado = fase === 'terminado';
  const errores = unirErrores(lote?.errores ?? [], rechazos);
  const sinErrores = terminado && lote && !errores.length && !noEnviados.length;
  // El loading se mantiene desde que inicia la carga hasta que el reporte queda listo
  let mensajeCarga = MENSAJES_CARGA[fase] ?? (generandoPDF ? 'Generando reporte PDF…' : '');
  if (fase === 'comprimiendo') {
    mensajeCarga = compresion ? `Comprimiendo archivo ${compresion.hechos + 1} de ${compresion.total}…` : 'Comprimiendo archivos…';
  }

  return (
    <div className="space-y-4" aria-live="polite">
      {mensajeCarga && (
        <div>
          {/* Loading ocupa todo su contenedor: se limita para no tapar el avance */}
          <div className="relative h-[120px] overflow-hidden rounded">
            <Loading />
          </div>
          <p className="mt-1 text-center font-semibold">{mensajeCarga}</p>
        </div>
      )}

      <Barra titulo="Envío de archivos" porcentaje={total ? Math.round((enviados / total) * 100) : 0} detalle={`${enviados} de ${total}`} />
      <Barra
        titulo="Procesamiento"
        porcentaje={lote?.porcentajeAvance ?? 0}
        detalle={`${lote?.porcentajeAvance ?? 0}%${lote?.duracionLegible ? ` · ${lote.duracionLegible}` : ''}`}
      />
      {lote?.loteId && <p className="text-gray-500">Lote N° {lote.loteId}</p>}
      <Contadores lote={lote} />

      {['comprimiendo', 'enviando'].includes(fase) && <p className="text-gray-600">No cierres esta ventana hasta que termine el envío.</p>}
      {fase === 'procesando' && <p className="text-gray-600">Archivos enviados. Puedes cerrar la ventana: el resultado queda en el historial.</p>}
      {aviso && <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700" role="alert">{aviso}</p>}

      {sinErrores && (
        <div className="flex flex-col items-center">
          <img src="/gifs/party-popper-confetti.gif" alt="" className="h-24 w-24" />
          <p className="font-bold text-green-600">¡Todos los archivos se subieron correctamente!</p>
        </div>
      )}

      {errores.length > 0 && (
        <div>
          <h3 className="mb-1 font-semibold text-red-600">Archivos con error ({errores.length})</h3>
          <Tabla columnas={COLUMNAS_ERROR} filas={errores} alto="max-h-[30vh]" />
        </div>
      )}

      {terminado && noEnviados.length > 0 && (
        <div>
          <h3 className="mb-1 font-semibold text-red-600">Archivos no enviados ({noEnviados.length})</h3>
          <ul className="max-h-[20vh] list-disc overflow-y-auto break-all rounded border px-3 py-2 pl-7">
            {noEnviados.map((nombre, i) => <li key={`${nombre}-${i}`}>{nombre}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ProgresoCarga;
