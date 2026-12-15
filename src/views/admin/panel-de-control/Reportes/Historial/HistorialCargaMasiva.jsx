import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import InputTextOneLine from '../../../../components/reusableComponents/InputTextOneLine';
import { SelectField } from '../../../../components/reusableComponents/InputSelect';
import { BOTON_BASE } from '../ReporteUI';
import { COLUMNAS_ERROR, ModalCarga, Pill, Tabla } from '../DataUploadModal/CargaMasivaUI';
import { listarCodigosError, listarErrores, listarHistorial } from '../DataUploadModal/cargaMasivaService';
import { ESTADOS_LOTE, formatearFechaHora, formatearFechaYHora } from '../DataUploadModal/cargaMasivaUtils';
import DetalleLote from './DetalleLote';
import Historial from './Historial';

const MAX_DIAS = 366;
const fechaISO = (fecha) => fecha.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

const filtrosIniciales = () => {
  const desde = new Date();
  desde.setMonth(desde.getMonth() - 3);
  return { desde: fechaISO(desde), hasta: fechaISO(new Date()), codigoSede: '', usuario: '', codigoError: '', loteId: '' };
};

const PAGINA_VACIA = { content: [], totalElements: 0, totalPages: 0 };

// El historial llega como lista completa y se pagina aquí; los errores ya vienen paginados (content).
const aPagina = (res, page, size) => {
  if (!Array.isArray(res)) return { ...PAGINA_VACIA, ...res };
  return { content: res.slice(page * size, (page + 1) * size), totalElements: res.length, totalPages: Math.ceil(res.length / size) };
};

// El formato de cada código es un objeto { clave: texto }; se toma el código y, si viene, su descripción.
const opcionDeCodigo = (item) => {
  const [primero, segundo] = Object.values(item);
  const value = item.codigo ?? primero;
  return { value, label: item.descripcion ?? item.mensaje ?? segundo ?? value };
};

const VISTAS = {
  lotes: {
    titulo: 'Subidas',
    size: 20,
    consultar: listarHistorial,
    filtros: ['desde', 'hasta', 'usuario'],
    requiereFechas: true,
    columnas: [
      { titulo: 'Lote', render: (l) => l.loteId },
      { titulo: 'Fecha y hora', render: (l) => formatearFechaYHora(l.fechaRegistro, l.horaRegistro) },
      { titulo: 'Usuario', render: (l) => l.usuarioRegistro },
      { titulo: 'Estado', render: (l) => <Pill estado={ESTADOS_LOTE[l.estado]} /> },
      { titulo: 'Total', clase: 'text-center font-semibold', render: (l) => l.totalArchivos },
      { titulo: 'Correctos', clase: 'text-center font-semibold text-green-600', render: (l) => l.archivosSubidos },
      { titulo: 'Fallidos', clase: 'text-center font-semibold text-red-600', render: (l) => l.noSubidos },
    ],
  },
  errores: {
    titulo: 'Errores',
    size: 50,
    consultar: listarErrores,
    filtros: ['desde', 'hasta', 'codigoSede', 'usuario', 'codigoError', 'loteId'],
    columnas: [
      { titulo: 'Lote', render: (e) => e.loteId },
      { titulo: 'Fecha y hora', render: (e) => formatearFechaHora(e.fechaRegistro) },
      { titulo: 'Sede', render: (e) => e.codigoSede },
      { titulo: 'Usuario', render: (e) => e.usuario },
      ...COLUMNAS_ERROR,
    ],
  },
};

const validarFiltros = ({ desde, hasta }) => {
  if (!desde || !hasta) return '';
  if (desde > hasta) return 'La fecha inicial no puede ser mayor que la final.';
  if ((new Date(hasta) - new Date(desde)) / 86400000 > MAX_DIAS) return `El rango de fechas no puede superar ${MAX_DIAS} días.`;
  return '';
};

const HistorialCargaMasiva = ({ closeModal, token, user, Sedes = [] }) => {
  const [vista, setVista] = useState('lotes');
  const [form, setForm] = useState(filtrosIniciales);
  // La consulta solo cambia al buscar, cambiar de pestaña o de página
  const [consulta, setConsulta] = useState(() => ({ filtros: filtrosIniciales(), page: 0 }));
  const [pagina, setPagina] = useState(PAGINA_VACIA);
  const [codigos, setCodigos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [loteSel, setLoteSel] = useState(null);
  const [verAnterior, setVerAnterior] = useState(false);

  const config = VISTAS[vista];

  useEffect(() => {
    listarCodigosError(token)
      .then((res) => setCodigos(res.map(opcionDeCodigo)))
      .catch((err) => console.error('No se pudieron cargar los códigos de error', err));
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const { consultar, size, filtros: nombres, requiereFechas } = VISTAS[vista];
    const filtros = Object.fromEntries(nombres.map((nombre) => [nombre, consulta.filtros[nombre].trim()]));
    if (requiereFechas && !(filtros.desde && filtros.hasta)) {
      setPagina(PAGINA_VACIA);
      setError('Las fechas Desde y Hasta son obligatorias.');
      setCargando(false);
      return undefined;
    }
    setCargando(true);
    setError('');
    consultar({ ...filtros, page: consulta.page, size }, token, signal)
      .then((res) => setPagina(aPagina(res, consulta.page, size)))
      .catch((err) => {
        if (signal.aborted) return;
        setError(err.message);
        setPagina(PAGINA_VACIA);
      })
      .finally(() => { if (!signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [vista, consulta, token]);

  const cambiar = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const buscar = (e) => {
    e.preventDefault();
    const invalido = validarFiltros(form);
    if (invalido) {
      setError(invalido);
      return;
    }
    setConsulta({ filtros: form, page: 0 });
  };

  const cambiarVista = (nueva) => {
    if (nueva === vista) return;
    setPagina(PAGINA_VACIA);
    setConsulta((prev) => ({ ...prev, page: 0 }));
    setVista(nueva);
  };

  const irAPagina = (page) => setConsulta((prev) => ({ ...prev, page }));

  // Cargas hechas con el método anterior (por índice)
  if (verAnterior) return <Historial closeModal={() => setVerAnterior(false)} token={token} user={user} />;

  return (
    <ModalCarga
      titulo="Historial de Carga Masiva"
      onClose={closeModal}
      ancho="max-w-[1200px]"
      acciones={
        <button type="button" onClick={() => setVerAnterior(true)} className="rounded border border-white/40 px-2 py-1 hover:bg-white/10">
          Historial anterior
        </button>
      }
    >
      {loteSel ? (
        <DetalleLote loteId={loteSel} token={token} onVolver={() => setLoteSel(null)} />
      ) : (
        <>
          <div className="flex gap-1 border-b">
            {Object.entries(VISTAS).map(([clave, { titulo }]) => (
              <button
                key={clave}
                type="button"
                onClick={() => cambiarVista(clave)}
                aria-pressed={vista === clave}
                className={`rounded-t px-4 py-1.5 font-semibold ${vista === clave ? 'bg-primario text-white' : 'text-gray-600 hover:bg-primarioClaro'}`}
              >
                {titulo}
              </button>
            ))}
          </div>

          <form onSubmit={buscar} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <InputTextOneLine label="Desde" name="desde" type="date" labelOnTop value={form.desde} onChange={cambiar} />
            <InputTextOneLine label="Hasta" name="hasta" type="date" labelOnTop value={form.hasta} onChange={cambiar} />
            <InputTextOneLine label="Usuario" name="usuario" labelOnTop value={form.usuario} onChange={cambiar} />
            {vista === 'errores' && (
              <>
                <SelectField
                  label="Sede"
                  name="codigoSede"
                  placeholder="Todas"
                  value={form.codigoSede}
                  options={Sedes.map((s) => ({ value: s.cod_sede, label: s.nombre_sede }))}
                  onChange={cambiar}
                />
                <SelectField label="Código de error" name="codigoError" placeholder="Todos" value={form.codigoError} options={codigos} onChange={cambiar} />
                <InputTextOneLine label="N° de lote" name="loteId" type="number" labelOnTop value={form.loteId} onChange={cambiar} />
              </>
            )}
            <button type="submit" disabled={cargando} className={`${BOTON_BASE} justify-center bg-blue-600 text-white hover:bg-blue-700`}>
              <FontAwesomeIcon icon={faMagnifyingGlass} /> Buscar
            </button>
          </form>

          {error && <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700" role="alert">{error}</p>}
          {vista === 'lotes' && <p className="text-gray-500">Haga clic en una subida para ver su detalle.</p>}

          <Tabla
            columnas={config.columnas}
            filas={cargando ? [] : pagina.content}
            vacio={cargando ? 'Cargando...' : 'No hay registros para los filtros elegidos'}
            onFila={(fila) => setLoteSel(fila.loteId)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-gray-600">{pagina.totalElements} registro(s)</span>
            {pagina.totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Página anterior" disabled={cargando || consulta.page === 0} onClick={() => irAPagina(consulta.page - 1)} className={`${BOTON_BASE} bg-[#fc6b03] text-white`}>
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
                <span>Página {consulta.page + 1} de {pagina.totalPages}</span>
                <button type="button" aria-label="Página siguiente" disabled={cargando || consulta.page + 1 >= pagina.totalPages} onClick={() => irAPagina(consulta.page + 1)} className={`${BOTON_BASE} bg-[#fc6b03] text-white`}>
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </ModalCarga>
  );
};

export default HistorialCargaMasiva;
