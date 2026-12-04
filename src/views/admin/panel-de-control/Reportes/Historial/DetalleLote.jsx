import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faDownload, faRotate, faSpinner } from '@fortawesome/free-solid-svg-icons';
import Swal from 'sweetalert2';
import PaginadorTabla from '../../../../components/reusableComponents/PaginadorTabla';
import { usePagination } from '../../../../utils/listUtils';
import { BOTON_BASE } from '../ReporteUI';
import { Barra, Contadores, Pill, Tabla } from '../DataUploadModal/CargaMasivaUI';
import { consultarLote, detalleLote } from '../DataUploadModal/cargaMasivaService';
import { descargarReporteLote } from '../DataUploadModal/reporteLotePDF';
import { ACCIONES, ESTADOS_DETALLE, ESTADOS_LOTE, formatearFechaHora } from '../DataUploadModal/cargaMasivaUtils';

const COLUMNAS = [
  { titulo: 'Archivo', clase: 'break-all', render: (d) => d.nombreArchivo },
  { titulo: 'Orden', render: (d) => d.orden || '—' },
  { titulo: 'Estado', render: (d) => <Pill estado={ESTADOS_DETALLE[d.estado]} /> },
  { titulo: 'Resultado', render: (d) => d.mensajeError || d.descripcionError || ACCIONES[d.accion] || '—' },
];

const DetalleLote = ({ loteId, token, onVolver }) => {
  const [lote, setLote] = useState(null);
  const [detalles, setDetalles] = useState([]);
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const paginacion = usePagination(detalles, 10);
  const { setCurrentPage } = paginacion;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError('');
    Promise.all([
      consultarLote(loteId, token, { incluirErrores: false, signal }),
      detalleLote(loteId, estado, token, signal),
    ])
      .then(([resumen, lista]) => {
        setLote(resumen);
        setDetalles(lista);
        setCurrentPage(1);
      })
      .catch((err) => { if (!signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [loteId, estado, token, recarga, setCurrentPage]);

  const descargarPDF = async () => {
    setGenerandoPDF(true);
    try {
      await descargarReporteLote(loteId, token);
    } catch (err) {
      Swal.fire('Error', `No se pudo generar el reporte. ${err.message}`, 'error');
    } finally {
      setGenerandoPDF(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onVolver} className={`${BOTON_BASE} border border-gray-300 bg-white`}>
          <FontAwesomeIcon icon={faArrowLeft} /> Volver
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRecarga((r) => r + 1)} className={`${BOTON_BASE} bg-blue-600 text-white hover:bg-blue-700`}>
            <FontAwesomeIcon icon={faRotate} /> Actualizar
          </button>
          <button type="button" onClick={descargarPDF} disabled={!lote?.terminado || generandoPDF} className={`${BOTON_BASE} bg-red-600 text-white hover:bg-red-700`}>
            <FontAwesomeIcon icon={generandoPDF ? faSpinner : faDownload} spin={generandoPDF} /> Descargar PDF
          </button>
        </div>
      </div>

      {error && <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700" role="alert">{error}</p>}

      {lote && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="font-semibold">Lote N° {lote.loteId}</h2>
            <Pill estado={ESTADOS_LOTE[lote.estado]} />
            <span>{lote.codigoSede} · {lote.usuario} · {formatearFechaHora(lote.fechaInicio)}</span>
            {lote.duracionLegible && <span className="text-gray-500">Duración: {lote.duracionLegible}</span>}
          </div>
          {!lote.terminado && <Barra titulo="Procesamiento" porcentaje={lote.porcentajeAvance ?? 0} detalle={`${lote.porcentajeAvance ?? 0}%`} />}
          <Contadores lote={lote} />
        </>
      )}

      <label className="flex items-center gap-2 font-semibold">
        Mostrar
        <select className="rounded-md border border-gray-300 px-2 py-1 font-normal" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos</option>
          {Object.entries(ESTADOS_DETALLE).map(([valor, { label }]) => <option key={valor} value={valor}>{label}</option>)}
        </select>
      </label>
      <Tabla columnas={COLUMNAS} filas={paginacion.paginatedData} />
      <PaginadorTabla paginacion={paginacion} total={detalles.length} etiqueta="archivos" />
    </div>
  );
};

export default DetalleLote;
