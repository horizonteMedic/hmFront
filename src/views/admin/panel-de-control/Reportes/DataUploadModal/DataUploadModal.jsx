import { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDownload, faFolderOpen, faRotateLeft, faSpinner, faUpload } from '@fortawesome/free-solid-svg-icons';
import Swal from 'sweetalert2';
import { SelectField } from '../../../../components/reusableComponents/InputSelect';
import PaginadorTabla from '../../../../components/reusableComponents/PaginadorTabla';
import { getFetch } from '../../../../utils/apiHelpers';
import { usePagination } from '../../../../utils/listUtils';
import { useAuthStore } from '../../../../../store/auth';
import { BOTON_BASE } from '../ReporteUI';
import { ModalCarga, Pill, Tabla } from './CargaMasivaUI';
import ProgresoCarga from './ProgresoCarga';
import { useCargaMasiva } from './useCargaMasiva';
import { descargarReporteLote } from './reporteLotePDF';
import { MB_PARA_COMPRIMIR } from './comprimirPesados';
import { clasificarArchivos, EXTENSIONES_PERMITIDAS, MAX_MB_ARCHIVO, SEDE_POR_DEFECTO } from './cargaMasivaUtils';

const COLUMNAS_SELECCION = [
  { titulo: 'N°', render: (a) => a.orden },
  { titulo: 'Nombre del archivo', clase: 'break-all', render: (a) => a.nombre },
  { titulo: 'Tamaño', clase: 'whitespace-nowrap', render: (a) => `${(a.tamanio / 1024 / 1024).toFixed(2)} MB` },
  {
    titulo: 'Estado',
    render: (a) => <Pill estado={a.motivo ? { label: a.motivo, clase: 'bg-red-100 text-red-700' } : { label: 'Listo', clase: 'bg-green-100 text-green-700' }} />,
  },
];

// Carga masiva por lotes. Con `conTipoArchivo` se elige además el tipo de examen de toda la carpeta.
const DataUploadModal = ({ closeModal, Sedes = [], user, conTipoArchivo = false }) => {
  const [codigoSede, setCodigoSede] = useState('');
  const [tipos, setTipos] = useState([]);
  const [nomenclatura, setNomenclatura] = useState('');
  const [archivos, setArchivos] = useState([]);
  const [soloInvalidos, setSoloInvalidos] = useState(false);
  const [generandoPDF, setGenerandoPDF] = useState(false);

  const { iniciar, reiniciar, ...carga } = useCargaMasiva(user);
  const enCarga = carga.fase !== 'inactivo';
  const terminado = carga.fase === 'terminado';

  const sede = Sedes.find((s) => s.cod_sede === codigoSede)
    ?? Sedes.find((s) => s.cod_sede === SEDE_POR_DEFECTO)
    ?? Sedes[0];

  const validos = useMemo(() => archivos.filter((a) => !a.motivo), [archivos]);
  const invalidos = useMemo(() => archivos.filter((a) => a.motivo), [archivos]);
  const paginacion = usePagination(soloInvalidos ? invalidos : archivos, 10);

  useEffect(() => {
    if (!conTipoArchivo) return;
    getFetch('/api/v01/ct/tipoArchivo', useAuthStore.getState().token)
      .then((res) => {
        if (!Array.isArray(res)) throw new Error('Respuesta inválida');
        setTipos(res.filter((t) => t.nomenclatura));
      })
      .catch(() => Swal.fire('Error', 'No se pudieron cargar los tipos de examen.', 'error'));
  }, [conTipoArchivo]);

  const mostrarSeleccion = (lista) => {
    setArchivos(lista);
    setSoloInvalidos(false);
    paginacion.setCurrentPage(1);
  };

  const seleccionarCarpeta = (e) => {
    mostrarSeleccion(clasificarArchivos(e.target.files));
    e.target.value = ''; // Permite volver a elegir la misma carpeta
  };

  const nuevaCarga = () => {
    reiniciar();
    mostrarSeleccion([]);
  };

  // Se lee el token al momento: la carga lo refresca antes de empezar
  const descargarPDF = async (resultado) => {
    setGenerandoPDF(true);
    try {
      await descargarReporteLote(resultado.lote, useAuthStore.getState().token, {
        rechazos: resultado.rechazos,
        omitidos: [
          ...invalidos.map((a) => ({ nombre: a.nombre, motivo: a.motivo })),
          ...resultado.noEnviados.map((nombre) => ({ nombre, motivo: 'No se envió' })),
        ],
      });
    } catch (error) {
      console.error('Error al generar el PDF:', error);
      Swal.fire('Error', `No se pudo generar el reporte. ${error.message}`, 'error');
    } finally {
      setGenerandoPDF(false);
    }
  };

  const confirmarSubida = async () => {
    if (!sede || (conTipoArchivo && !nomenclatura) || !validos.length) {
      Swal.fire('Faltan datos', `Selecciona la sede${conTipoArchivo ? ', el tipo de examen' : ''} y una carpeta con archivos válidos.`, 'warning');
      return;
    }

    const omitidos = invalidos.length ? ` ${invalidos.length} archivo(s) no válidos no se enviarán.` : '';
    const { isConfirmed } = await Swal.fire({
      title: 'Confirmar',
      text: `¿Estás seguro de subir ${validos.length} archivo(s) a la sede ${sede.nombre_sede}?${omitidos}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Confirmar',
      cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;

    try {
      const resultado = await iniciar({
        archivos: validos.map((a) => a.file),
        codigoSede: sede.cod_sede,
        nomenclatura: conTipoArchivo ? nomenclatura : null,
      });
      if (resultado?.lote) descargarPDF(resultado);
    } catch (error) {
      Swal.fire('No se pudo iniciar la carga', error.message, 'error');
    }
  };

  const cerrar = async () => {
    if (['comprimiendo', 'enviando'].includes(carga.fase)) {
      const { isConfirmed } = await Swal.fire({
        title: '¿Detener el envío?',
        text: 'Los archivos que faltan no se subirán. Los ya enviados se seguirán procesando.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Detener y cerrar',
        cancelButtonText: 'Seguir subiendo',
      });
      if (!isConfirmed) return;
    }
    closeModal();
  };

  return (
    <ModalCarga titulo={`Subir Carga Masiva de Datos${conTipoArchivo ? ' por Examen' : ''}`} onClose={cerrar}>
      {!enCarga && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Sede"
              name="sedeCarga"
              value={sede?.cod_sede ?? ''}
              options={Sedes.map((s) => ({ value: s.cod_sede, label: s.nombre_sede }))}
              onChange={(e) => setCodigoSede(e.target.value)}
            />
            {conTipoArchivo && (
              <SelectField
                label="Tipo de examen"
                name="tipoArchivoCarga"
                value={nomenclatura}
                options={tipos.map((t) => ({ value: t.nomenclatura, label: t.nombre }))}
                onChange={(e) => setNomenclatura(e.target.value)}
              />
            )}
          </div>

          <div className="rounded border border-dashed border-gray-400 bg-primarioClaro p-4 text-center">
            <label className={`${BOTON_BASE} cursor-pointer bg-blue-600 text-white hover:bg-blue-700`}>
              <FontAwesomeIcon icon={faFolderOpen} /> {archivos.length ? 'Cambiar carpeta' : 'Elegir carpeta'}
              <input type="file" multiple webkitdirectory="" directory="" onChange={seleccionarCarpeta} className="sr-only" />
            </label>
            <p className="mt-2 text-gray-600">
              {EXTENSIONES_PERMITIDAS.join(', ').toUpperCase()} de hasta {MAX_MB_ARCHIVO} MB cada uno.
              Los PDF de más de {MB_PARA_COMPRIMIR} MB se comprimen antes de enviarse.
            </p>
            <p className="text-gray-600">
              {conTipoArchivo
                ? 'El nombre de cada archivo debe empezar con el N° de orden (primeros 5 caracteres).'
                : 'Nombres válidos: ORDEN-NOMENCLATURA-xxx.pdf o NOMENCLATURA-xxx-ORDEN.pdf'}
            </p>
          </div>

          {archivos.length > 0 && (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {archivos.length} archivo(s): <span className="text-green-600">{validos.length} listos</span>
                  {invalidos.length > 0 && <span className="text-red-600"> · {invalidos.length} no válidos</span>}
                </p>
                {invalidos.length > 0 && (
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={soloInvalidos}
                      onChange={(e) => { setSoloInvalidos(e.target.checked); paginacion.setCurrentPage(1); }}
                    />
                    Ver solo los no válidos
                  </label>
                )}
              </div>
              <Tabla columnas={COLUMNAS_SELECCION} filas={paginacion.paginatedData} />
              <PaginadorTabla paginacion={paginacion} total={soloInvalidos ? invalidos.length : archivos.length} etiqueta="archivos" />
            </div>
          )}

          <div className="flex justify-end">
            <button type="button" onClick={confirmarSubida} disabled={!validos.length} className={`${BOTON_BASE} bg-green-700 text-white hover:bg-green-800`}>
              <FontAwesomeIcon icon={faUpload} /> Subir {validos.length || ''} archivos
            </button>
          </div>
        </>
      )}

      {enCarga && <ProgresoCarga {...carga} generandoPDF={generandoPDF} />}

      {terminado && (
        <div className="flex flex-wrap justify-end gap-2">
          {carga.lote?.terminado && (
            <button
              type="button"
              onClick={() => descargarPDF(carga)}
              disabled={generandoPDF}
              className={`${BOTON_BASE} bg-red-600 text-white hover:bg-red-700`}
            >
              <FontAwesomeIcon icon={generandoPDF ? faSpinner : faDownload} spin={generandoPDF} /> Descargar PDF
            </button>
          )}
          <button type="button" onClick={nuevaCarga} className={`${BOTON_BASE} bg-blue-600 text-white hover:bg-blue-700`}>
            <FontAwesomeIcon icon={faRotateLeft} /> Nueva carga
          </button>
        </div>
      )}
    </ModalCarga>
  );
};

export default DataUploadModal;
