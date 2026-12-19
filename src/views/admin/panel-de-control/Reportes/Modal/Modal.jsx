import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUp, faClock, faHourglassHalf, faTriangleExclamation, faCircleCheck, faPaperPlane, faFilePdf, faFileImage, faDownload, faPlus, faFileCsv, faRotate, faXmark, faFile, faFileExcel, faSpinner, faMagnifyingGlass, faTableCellsLarge, faTableList, faCalendarDays, faCheck } from '@fortawesome/free-solid-svg-icons';
import { GetHistoryUser } from '../model/getHistoryUser';
import { GetlistArchivos } from '../model/getlistArchivos';
import ModalUpload from '../ModalsDeSubida/ModalUpload';
import { GetArchivosSubidos } from '../model/getArchivosSubidos';
import { ReadArchivos, DeleteArchivos64 } from '../model/readArchivos';
import Swal from 'sweetalert2';
import { AutorizarEnvioCorreo, GetCorreosGuardados } from '../ModalCorreo/controllerModalCorreo';
import ModalListaCorreos from '../ModalCorreo/ModalListaCorreos';
import { TEXTO_ADAPTATIVO, BOTON_BASE, InfoTooltip, fechaDMA } from '../ReporteUI';
import SelectorTipoArchivo from './SelectorTipoArchivo';

const EXTENSIONES_IMAGEN = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];

// Archivos destacados: los 3 primeros de la celda salen, en este orden, del primer tipo que exista de cada lista.
// Si un examen no tiene ninguno de una lista, ese lugar lo ocupa cualquier otro archivo.
const PRIORIDAD_CAMO = ['CAMO', 'CAMO ADM'];
const PRIORIDAD_EMO = ['EMPO', 'EMOA', 'EMOR', 'INFORME EMO'];
const PRIORIDAD_RX = ['RX CL', 'RX CL2', 'INFORME RADIOGRAFICO', 'RAYOS X TORAX', 'RX TORAX', 'OIT', 'INFORME RADIOGRAFICO 2'];

const normalizarNomenclatura = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

// El EMO que corresponde al tipo de examen va primero (preocupacional → EMPO, anual → EMOA, retiro → EMOR).
const prioridadEmo = (examen) => {
  const tipo = normalizarNomenclatura(examen);
  const propio = tipo.includes('PRE') ? 'EMPO' : tipo.includes('ANUAL') ? 'EMOA' : tipo.includes('RETIRO') ? 'EMOR' : null;
  return propio ? [propio, ...PRIORIDAD_EMO.filter(n => n !== propio)] : PRIORIDAD_EMO;
};

// Devuelve primero los destacados en orden (CAMO, EMO, RX). Si falta alguno, los siguientes suben un lugar
// y los huecos del final los ocupan los demás archivos, en su orden original.
const ordenarPorPrioridad = (archivos, examen, nomenclaturaDe) => {
  const restantes = [...archivos];
  const destacados = [];
  [PRIORIDAD_CAMO, prioridadEmo(examen), PRIORIDAD_RX].forEach((lista) => {
    for (const nomenclatura of lista) {
      const i = restantes.findIndex(a => normalizarNomenclatura(nomenclaturaDe(a)) === nomenclatura);
      if (i !== -1) {
        destacados.push(restantes.splice(i, 1)[0]);
        return;
      }
    }
  });
  return [...destacados, ...restantes];
};

// Grupos del panel "Ver todos". Cada archivo cae en el primer grupo cuya regla coincide con su
// nomenclatura o con el nombre de su tipo; lo que no coincide con ninguno va a "Otros".
const GRUPOS_ARCHIVOS = [
  { id: 'aptitud', titulo: 'Aptitud y EMO', regla: /^(CAMO|EMPO|EMOA|EMOR|INFORME EMO|ANEXO|TEST ALTURA|TEST CALIENTE)\b/ },
  { id: 'imagenes', titulo: 'Rayos X e imágenes', regla: /^(RX|RAYOS X|INFORME RADIOGRAFICO|OIT|RESMAG)\b|RESONANCIA|RADIOGRAF/ },
  { id: 'laboratorio', titulo: 'Laboratorio', regla: /^(LABORATORIO|MERCURIO|PLOMO|METALES|EXAMEN DE MANGANESO|MANIPULADOR|COVID)\b|LABORATORIO/ },
  { id: 'cardio', titulo: 'Cardiología y espirometría', regla: /^(ELECTROCARDIOGRAMA|ESPIROMETRIA|PRUEBA DE ESFUERZO|RIESGO CARDIOVASCULAR|CCV)\b/ },
  { id: 'psico', titulo: 'Psicología y psicosensométrico', regla: /^(PSICO|INFORME PSICOLOGICO)/ },
  { id: 'especialidades', titulo: 'Oftalmología y otras especialidades', regla: /^(OFTALMOLOGIA|AUDIOMETRIA|ODONTO)/ },
  { id: 'interconsultas', titulo: 'Interconsultas', regla: /^INTERCONSULTA/ },
  { id: 'documentos', titulo: 'Documentos del paciente', regla: /^(DNI|FICHA DE DATOS|DECLARACION|RECETA|LINC|MTR)\b/ },
];
const GRUPO_OTROS = { id: 'otros', titulo: 'Otros' };

const grupoDe = (nomenclatura, tipoNombre) => {
  const textos = [normalizarNomenclatura(nomenclatura), normalizarNomenclatura(tipoNombre)].filter(Boolean);
  return GRUPOS_ARCHIVOS.find(g => textos.some(t => g.regla.test(t))) ?? GRUPO_OTROS;
};

// Orden natural: "INTERCONSULTA 2" antes que "INTERCONSULTA 10".
const compararNatural = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

// Dato de la card de un examen: etiqueta gris arriba y valor debajo.
// Título de cada bloque: pequeño, en mayúsculas y con color propio para no confundirse con el valor.
const TITULO_CAMPO = 'text-[0.8em] font-bold uppercase tracking-wider text-sky-800';

const Campo = ({ label, children, className = '' }) => (
  <div className={`min-w-0 ${className}`}>
    <dt className={TITULO_CAMPO}>{label}</dt>
    <dd className="break-words font-medium text-gray-900">{children || <span className="text-gray-400">—</span>}</dd>
  </div>
);

// Color de la etiqueta de estado según su texto (NO APTO se revisa antes que APTO).
const colorEstado = (estado) => {
  const e = normalizarNomenclatura(estado);
  if (e.includes('NO APTO')) return 'bg-red-100 text-red-700 border-red-200';
  if (e.includes('PENDIENTE') || e.includes('OBSERV')) return 'bg-amber-100 text-amber-800 border-amber-200';
  if (e.includes('APTO')) return 'bg-green-100 text-green-700 border-green-200';
  return 'bg-gray-100 text-gray-700 border-gray-200';
};

// Para mostrar nombres de archivo dentro del html de SweetAlert sin que se interpreten como etiquetas.
const escaparHtml = (texto) =>
  String(texto ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const Modal = ({ closeModal, archivosList, openModalCorreo, openModalEditCorreo, refreshe, user, iduser, start, end, sede, dni, nombre, empresa, contrata, token, name, apell, Acces, remoto = false }) => {

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listarchivos, setListarchivos] = useState([]);
  // Hasta conocer los tipos habilitados del usuario no se sabe qué archivos puede ver
  const [cargandoTipos, setCargandoTipos] = useState(true);
  const [read, setRead] = useState([])
  const [reload, setReload] = useState(0)
  const [openview, setOpenview] = useState(false)

  const [modalArchivos, setModalArchivos] = useState(false);
  const [datosarc, setDatosarc] = useState(null)
  const [currentFile, setCurrentFile] = useState(null);
  // Fila (examen) para la que se está eligiendo el tipo de archivo a subir
  const [selectorSubida, setSelectorSubida] = useState(null);
  // Mientras se consulta la lista de archivos se muestra un skeleton en la columna Archivos
  const [cargandoArchivos, setCargandoArchivos] = useState(true);
  // Cuántos archivos se muestran en la celda; el resto se ve en el panel "Ver todos".
  const ARCHIVOS_VISIBLES = 3;
  // Examen cuyo panel con todos los archivos está abierto, y el filtro de ese panel.
  const [panelArchivos, setPanelArchivos] = useState(null);
  const [busquedaArchivos, setBusquedaArchivos] = useState('');
  const abrirPanelArchivos = (dataItem) => { setBusquedaArchivos(''); setPanelArchivos(dataItem); };

  // Cómo se muestran los exámenes: en cards (por defecto) o en la tabla anterior.
  const [vista, setVista] = useState('tabla');

  const [correosPendientesYEnviados, setCorreosPendientesYEnviados] = useState([])

  const [modalListaCorreos, setModalListaCorreos] = useState(false);
  const [datosListaCorreos, setDatosListaCorreos] = useState({ title: '', lista: [] });

  const openViewCorreos = (title, lista) => {
    setDatosListaCorreos({ title, lista });
    setModalListaCorreos(true);
  };

  const obtenerCorreosPendientes = async (norden) => {
    return await GetCorreosGuardados(norden, 'pendiente', token);
  }
  const obtenerCorreosEnviados = async (norden) => {
    return await GetCorreosGuardados(norden, 'enviado', token);
  }
  const obtenerCorreosEnProgreso = async (norden) => {
    return await GetCorreosGuardados(norden, 'en progreso', token);
  }
  const obtenerCorreosError = async (norden) => {
    return await GetCorreosGuardados(norden, 'error', token);
  }

  useEffect(() => {
    setLoading(true);
    GetHistoryUser(user, start, end, sede, dni, empresa, contrata, token, remoto)
      .then(response => {
        if (response.mensaje === 'No value present' || response.mensaje === 'Cannot invoke "java.util.List.stream()" because "listadoHP" is null') {
          setData([]);
        } else {
          setData(Array.isArray(response) ? response : []);
        }
      })
      .catch(() => {
        setData([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    GetlistArchivos(token, iduser)
      .then(response => {
        setListarchivos(Array.isArray(response) ? response : []);
      })
      .catch(error => {
        console.error('Error al traer los tipos de archivo del usuario', error);
      })
      .finally(() => {
        setCargandoTipos(false);
      });

  }, []);

  useEffect(() => {
    if (data && data.length > 0) {

      const fetchArchivos = async () => {
        setCargandoArchivos(true);
        // Se consultan todas las historias a la vez para que el skeleton dure lo menos posible.
        const resultados = await Promise.allSettled(
          data.map(item => GetArchivosSubidos(item.historiaClinica, iduser, token, remoto))
        );
        const archivosPorHistoria = {};
        resultados.forEach((r, i) => {
          if (r.status === 'fulfilled') {
            archivosPorHistoria[data[i].historiaClinica] = r.value;
          } else {
            console.error('Error fetching archivos for historiaClinica', data[i].historiaClinica, r.reason);
          }
        });
        setRead(archivosPorHistoria);
        setCargandoArchivos(false);
      };

      const fetchCorreos = async () => {
        const promises = data.map(async (item) => {
          const pendientesPromise = obtenerCorreosPendientes(item.orden)
          const enviadosPromise = obtenerCorreosEnviados(item.orden)
          const enProgresoPromise = obtenerCorreosEnProgreso(item.orden)
          const errorPromise = obtenerCorreosError(item.orden)

          const [pendientes, enviados, enProgreso, conError] = await Promise.all([
            pendientesPromise,
            enviadosPromise,
            enProgresoPromise,
            errorPromise
          ]);
          return {
            orden: item.orden,
            pendientes: pendientes ?? [],
            enviados: enviados ?? [],
            enProgreso: enProgreso ?? [],
            conError: conError ?? []
          };
        });

        const resultados = await Promise.all(promises);
        console.log({ resultados })
        return resultados;
      };
      fetchArchivos();
      // Los correos solo se consultan si alguna de sus columnas está visible.
      if (puedeGestionarCorreo || puedeAutorizarCorreo) {
        fetchCorreos().then(resultados => {
          setCorreosPendientesYEnviados(resultados);
        });
      }
    }
  }, [data, reload])

  const reloadread = () => {
    setReload(reload + 1)
  }

  useEffect(() => {
    reloadread();
  }, [refreshe])

  // Busca el tipo entre los habilitados para el usuario: por id y, solo en pacientes remotos (sus ids
  // pueden ser otros), también por nomenclatura. Los archivos sin tipo habilitado no se muestran.
  const tipoDeArchivo = (readItem) => {
    const porId = listarchivos.find(archivo => archivo.id === readItem.id_tipo_archivo);
    if (porId) return porId;
    if (!remoto) return null;
    const nomenclatura = String(readItem.nomenclatura ?? '').trim().toUpperCase();
    if (!nomenclatura) return null;
    return listarchivos.find(archivo => String(archivo.nomenclatura ?? '').trim().toUpperCase() === nomenclatura) ?? null;
  };

  // Datos para pintar cada archivo: ícono según extensión, color del tipo y textos a mostrar.
  const infoArchivo = (readItem) => {
    const tipo = tipoDeArchivo(readItem);
    const extension = String(tipo?.extension || String(readItem.nombreArchivo ?? '').split('.').pop() || '').toLowerCase();
    const icono = extension === 'pdf'
      ? faFilePdf
      : ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)
        ? faFileImage
        : ['xlsx', 'xls', 'csv'].includes(extension)
          ? faFileCsv
          : faFile;
    return {
      icono,
      color: tipo?.codigo || '#64748b',
      nomenclatura: readItem.nomenclatura || tipo?.nomenclatura || '',
      tipoNombre: tipo?.nombre || '',
      nombreArchivo: readItem.nombreArchivo || '',
    };
  };

  const openModalArchivos = (archivoItem, historiaClinica, orden, contrata) => {
    const combinedParam = {
      archivoItem: archivoItem,
      historiaClinica: historiaClinica,
      orden: orden,
      nombres: name,
      apellidos: apell,
      contrata: contrata
    };
    setDatosarc(combinedParam)
    setModalArchivos(true);
  };

  const closeModalArchivos = () => {
    setModalArchivos(false);
  };

  const ReadFileBase64 = (response) => {
    const fileType = String(response.nombreArchivo ?? '').split('.').pop().toLowerCase();
    const byteCharacters = atob(response.fileBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    // Solo PDF e imágenes se pueden previsualizar; el resto (Excel, Word…) solo se descarga.
    const vista = fileType === 'pdf' ? 'pdf' : EXTENSIONES_IMAGEN.includes(fileType) ? 'imagen' : 'descarga';
    const mime = vista === 'pdf'
      ? 'application/pdf'
      : vista === 'imagen'
        ? `image/${fileType === 'jpg' ? 'jpeg' : fileType}`
        : 'application/octet-stream';
    const blob = new Blob([byteArray], { type: mime });

    const fileDataUri = URL.createObjectURL(blob);
    setCurrentFile({ uri: fileDataUri, name: response.nombreArchivo, type: mime, vista, extension: fileType });
  };


  const GetBase64 = (historia, readItem) => {
    // Si la búsqueda ya trajo el archivo (p. ej. desde un servidor remoto), se abre directo.
    if (readItem.fileBase64) {
      ReadFileBase64(readItem);
      return;
    }
    const id_archivo = readItem.id_tipo_archivo;
    setOpenview(true)
    ReadArchivos(historia, id_archivo, token, remoto)
      .then(response => {
        ReadFileBase64(response);
      })
      .catch(() => {
        Swal.fire({ title: 'Error', text: 'No se pudo abrir el archivo.', icon: 'error' });
      })
      .finally(() => {
        setOpenview(false)
      })
  };

  // Ids de archivos que se están eliminando: se muestran con un spinner y no se pueden abrir ni volver a eliminar.
  const [eliminando, setEliminando] = useState({});

  const DeleteBase64 = async (id, nombreArchivo) => {
    if (remoto || eliminando[id]) return;
    const confirmacion = await Swal.fire({
      title: "¿Eliminar archivo?",
      html: `Está por eliminar: <strong>${escaparHtml(nombreArchivo || 'archivo sin nombre')}</strong><br>Este cambio no se puede revertir.`,
      icon: "warning",
      iconColor: '#e7333f',
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    });
    if (!confirmacion.isConfirmed) return;

    setEliminando(prev => ({ ...prev, [id]: true }));
    try {
      await DeleteArchivos64(id, token);
      // Se quita de la lista al instante y luego se refresca desde el servidor.
      setRead(prev => Object.fromEntries(
        Object.entries(prev).map(([hc, lista]) => [hc, Array.isArray(lista) ? lista.filter(a => a.id !== id) : lista])
      ));
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Archivo eliminado',
        showConfirmButton: false,
        timer: 2500,
        timerProgressBar: true,
      });
      reloadread();
    } catch (error) {
      console.error('Error al eliminar archivo', id, error);
      Swal.fire({
        title: "No se pudo eliminar",
        html: `${escaparHtml(nombreArchivo || 'El archivo')} no se eliminó.<br><span style="color:#6b7280">${escaparHtml(error?.message || 'Error desconocido.')}</span>`,
        icon: "error",
        confirmButtonColor: "#233245",
      });
    } finally {
      setEliminando(prev => {
        const resto = { ...prev };
        delete resto[id];
        return resto;
      });
    }
  };



  const enviarAutorizacionCorreo = (ordenYSede) => {
    AutorizarEnvioCorreo(ordenYSede, token, () => {
      reloadread();
    });
  }

  // Para pacientes remotos la columna "Subir" no se muestra nunca, aunque el usuario tenga el permiso.
  // Para pacientes locales depende del permiso "Subir Reportes".
  const puedeSubir = !remoto && Acces("Reportes", "Subir Reportes");
  const puedeDescargar = Acces("Reportes", "Descargar Reportes");
  // Igual que "Subir": los archivos de pacientes remotos no se pueden eliminar, aunque el usuario tenga el permiso.
  // Con esto tampoco aparece el "i" de la cabecera ni el clic derecho sobre los archivos.
  const puedeEliminar = !remoto && Acces("Reportes", "Eliminar Reportes");
  // Los endpoints de correo no reciben "remoto", así que tampoco se muestran para pacientes remotos.
  const puedeGestionarCorreo = !remoto && Acces("Reportes", "Registrar Correo a Enviar");
  const puedeAutorizarCorreo = !remoto && Acces("Reportes", "Autorizar Envio Correo");
  const totalColumnas = 10 + [puedeSubir, puedeDescargar, puedeGestionarCorreo, puedeAutorizarCorreo].filter(Boolean).length;

  // Las cabeceras pueden partirse en dos líneas para que la tabla entre sin scroll horizontal en pantallas HD.
  const th = "border px-1.5 py-1.5 text-center font-semibold leading-tight";
  const td = "border px-1.5 py-1.5 align-top";
  // Botones de las columnas de correo: del tamaño de su contenido.
  const BOTON_CORREO = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold transition active:scale-95";
  const BOTON_CORREO_SUAVE = `${BOTON_CORREO} border border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
  const BOTON_CORREO_ENVIAR = `${BOTON_CORREO} border border-green-700 bg-green-700 text-white hover:bg-green-800`;

  const resumenCorreos = (dataItem) => {
    const correos = correosPendientesYEnviados?.find(item => item.orden === dataItem.orden);
    return {
      correos,
      pendientes: correos?.pendientes?.length || 0,
      enviados: correos?.enviados?.length || 0,
      conError: correos?.conError?.length || 0,
      enProgreso: correos?.enProgreso?.length || 0,
    };
  };

  // Contadores de correo compactos: ícono + número en una cuadrícula 2x2. El nombre completo
  // aparece al pasar el mouse y, si hay correos, al hacer clic se abre su detalle.
  const ContadoresCorreo = ({ dataItem, correos, pendientes, enviados, conError, enProgreso }) => {
    const items = [
      { label: 'Pendientes', valor: pendientes, icono: faClock, color: 'text-amber-700 bg-amber-50 border-amber-200', accion: 'editar', onClick: () => openModalEditCorreo(dataItem.orden, dataItem.historiaClinica) },
      { label: 'En cola', valor: enProgreso, icono: faHourglassHalf, color: 'text-blue-700 bg-blue-50 border-blue-200', accion: 'ver', onClick: () => openViewCorreos('Correos En Cola', correos.enProgreso) },
      { label: 'Error al enviar', valor: conError, icono: faTriangleExclamation, color: 'text-red-700 bg-red-50 border-red-200', accion: 'ver', onClick: () => openViewCorreos('Correos con Error', correos.conError) },
      { label: 'Enviados', valor: enviados, icono: faCircleCheck, color: 'text-green-700 bg-green-50 border-green-200', accion: 'ver', onClick: () => openViewCorreos('Correos Enviados', correos.enviados) },
    ];
    return (
      <div className="grid grid-cols-2 gap-1">
        {items.map(({ label, valor, icono, color, accion, onClick }) => (
          <button
            key={label}
            type="button"
            disabled={valor === 0}
            onClick={onClick}
            title={`${label}: ${valor}${valor > 0 ? (accion === 'editar' ? ' · clic para editar' : ' · clic para ver') : ''}`}
            aria-label={`${label}: ${valor}`}
            className={`flex items-center justify-center gap-1 rounded border px-1.5 py-0.5 font-semibold tabular-nums transition ${valor > 0 ? `${color} hover:brightness-95` : 'cursor-default border-gray-200 bg-gray-50 text-gray-400'}`}
          >
            <FontAwesomeIcon icon={icono} />
            {valor}
          </button>
        ))}
      </div>
    );
  };

  // Ancho fijo para que todos los archivos queden alineados entre filas (min-width en un <td> no es fiable).
  const ANCHO_ARCHIVOS = 'w-[170px]';
  // Los íconos usan fixedWidth: PDF e imagen tienen anchos distintos y desalineaban el texto.
  const chipBase = 'flex w-full items-center gap-1.5 rounded-md border px-1.5 py-1';

  // Un archivo: ícono + nomenclatura. Clic lo abre, clic derecho lo elimina y el nombre completo sale al pasar el mouse.
  const renderChip = (hc, readItem, readIndex) => {
    const info = infoArchivo(readItem);
    const borrando = !!eliminando[readItem.id];
    const etiqueta = info.nomenclatura || info.tipoNombre || 'Archivo';
    return (
      <button
        key={readItem.id ?? readIndex}
        type="button"
        disabled={openview || borrando}
        aria-busy={borrando}
        aria-label={info.nombreArchivo || etiqueta}
        {...(puedeEliminar ? { onContextMenu: (e) => { e.preventDefault(); if (!borrando) DeleteBase64(readItem.id, readItem.nombreArchivo); } } : {})}
        onClick={() => GetBase64(hc, readItem)}
        title={borrando ? `Eliminando ${info.nombreArchivo}…` : (info.nombreArchivo || etiqueta)}
        className={`${chipBase} text-left transition hover:brightness-95 disabled:cursor-wait ${borrando ? '' : 'disabled:opacity-50'}`}
        style={borrando ? {
          backgroundColor: '#fef2f2',
          borderColor: '#fca5a5',
        } : {
          // Fondo neutro: el color del tipo va solo en el ícono.
          backgroundColor: '#ffffff',
          borderColor: '#e5e7eb',
        }}
      >
        {borrando
          ? <FontAwesomeIcon icon={faSpinner} spin fixedWidth className="shrink-0 text-[1.2em] text-red-500" />
          : <FontAwesomeIcon icon={info.icono} fixedWidth className="shrink-0 text-[1.2em]" style={{ color: info.color }} />}
        <span className={`min-w-0 break-words text-left font-bold leading-tight ${borrando ? 'text-red-700/60' : 'text-gray-800'}`}>{etiqueta}</span>
      </button>
    );
  };

  // Archivos visibles de un examen, con los destacados (CAMO, EMO, RX) primero.
  const archivosDe = (dataItem) => ordenarPorPrioridad(
    (Array.isArray(read[dataItem.historiaClinica]) ? read[dataItem.historiaClinica] : []).filter(tipoDeArchivo),
    dataItem.examen,
    (a) => infoArchivo(a).nomenclatura,
  );

  // Filtra por nomenclatura, nombre del tipo o nombre del archivo (term ya en minúsculas y sin espacios extremos).
  const filtrarArchivos = (archivos, term) => term
    ? archivos.filter(a => {
        const info = infoArchivo(a);
        return [info.nomenclatura, info.tipoNombre, info.nombreArchivo].some(t => String(t ?? '').toLowerCase().includes(term));
      })
    : archivos;

  // Celda de archivos de un examen: solo los primeros ARCHIVOS_VISIBLES, para que la fila no crezca.
  // El resto se abre en un panel aparte ("Ver todos").
  const renderArchivos = (dataItem) => {
    const hc = dataItem.historiaClinica;
    const archivos = archivosDe(dataItem);
    const ocultos = archivos.length - ARCHIVOS_VISIBLES;

    if (cargandoArchivos || cargandoTipos) {
      return (
        <div aria-hidden className={`${chipBase} ${ANCHO_ARCHIVOS} animate-pulse border-gray-200 bg-gray-50`}>
          <span className="h-[1.2em] w-[1em] shrink-0 rounded bg-gray-300" />
          <span className="h-[0.8em] w-10 shrink-0 rounded bg-gray-300" />
          <span className="w-0 overflow-hidden">&nbsp;</span>
        </div>
      );
    }
    if (archivos.length === 0) {
      return <div className={`${ANCHO_ARCHIVOS} flex items-center whitespace-nowrap px-2 py-[calc(0.25rem+1px)] text-gray-400`}>Sin archivos</div>;
    }
    return (
      <div className={`${ANCHO_ARCHIVOS} flex flex-col gap-1.5`}>
        {archivos.slice(0, ARCHIVOS_VISIBLES).map((readItem, i) => renderChip(hc, readItem, i))}
        {ocultos > 0 && (
          <button
            type="button"
            onClick={() => abrirPanelArchivos(dataItem)}
            title={`Ver los ${archivos.length} archivos de esta orden`}
            className="flex items-center justify-center gap-1 whitespace-nowrap rounded-md border border-dashed border-blue-300 px-2 py-0.5 font-semibold text-blue-600 hover:border-blue-500 hover:bg-blue-50"
          >
            <FontAwesomeIcon icon={faTableCellsLarge} className="text-[0.85em]" /> Ver todos ({archivos.length})
          </button>
        )}
      </div>
    );
  };

  // Agrupa los archivos por categoría (en el orden de GRUPOS_ARCHIVOS, "Otros" al final) y los ordena
  // alfabéticamente dentro de cada grupo. Los grupos sin archivos no se devuelven.
  const agruparArchivos = (archivos) => {
    const porGrupo = new Map([...GRUPOS_ARCHIVOS, GRUPO_OTROS].map(g => [g.id, { grupo: g, items: [] }]));
    archivos.forEach(readItem => {
      const info = infoArchivo(readItem);
      porGrupo.get(grupoDe(info.nomenclatura, info.tipoNombre).id).items.push({ readItem, info });
    });
    return [...porGrupo.values()]
      .filter(g => g.items.length > 0)
      .map(g => ({
        ...g,
        items: g.items.sort((a, b) => compararNatural(a.info.nomenclatura || a.info.tipoNombre, b.info.nomenclatura || b.info.tipoNombre)),
      }));
  };

  // Fila del panel "Ver todos": fondo neutro, el color del tipo solo en el ícono, y debajo el nombre del archivo.
  const renderFilaArchivo = (hc, readItem, info) => {
    const borrando = !!eliminando[readItem.id];
    const etiqueta = info.nomenclatura || info.tipoNombre || 'Archivo';
    return (
      <button
        type="button"
        disabled={openview || borrando}
        aria-busy={borrando}
        aria-label={info.nombreArchivo || etiqueta}
        {...(puedeEliminar ? { onContextMenu: (e) => { e.preventDefault(); if (!borrando) DeleteBase64(readItem.id, readItem.nombreArchivo); } } : {})}
        onClick={() => GetBase64(hc, readItem)}
        title={borrando ? `Eliminando ${info.nombreArchivo}…` : (info.nombreArchivo || etiqueta)}
        className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left transition hover:bg-blue-50 disabled:cursor-wait ${borrando ? 'bg-red-50' : 'disabled:opacity-50'}`}
      >
        {borrando
          ? <FontAwesomeIcon icon={faSpinner} spin fixedWidth className="shrink-0 text-[1.3em] text-red-500" />
          : <FontAwesomeIcon icon={info.icono} fixedWidth className="shrink-0 text-[1.3em]" style={{ color: info.color }} />}
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold leading-tight ${borrando ? 'text-red-700/60' : 'text-gray-800'}`}>{etiqueta}</span>
          {info.nombreArchivo && <span className="block truncate text-[0.85em] text-gray-500">{info.nombreArchivo}</span>}
        </span>
      </button>
    );
  };

  // Panel con todos los archivos de una orden, agrupados por categoría y con buscador.
  const renderPanelArchivos = () => {
    if (!panelArchivos) return null;
    const hc = panelArchivos.historiaClinica;
    const archivos = archivosDe(panelArchivos);
    const term = busquedaArchivos.trim().toLowerCase();
    const filtrados = filtrarArchivos(archivos, term);
    const cerrar = () => setPanelArchivos(null);
    return (
      <div className={`fixed inset-0 z-[55] flex items-center justify-center bg-gray-800/50 p-4 text-gray-800 ${TEXTO_ADAPTATIVO}`} onClick={cerrar}>
        <div className="flex max-h-[85vh] w-full max-w-[860px] flex-col overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between gap-3 bg-primario px-4 py-2.5 text-white">
            <div className="min-w-0">
              <h2 className="text-[1.05em] font-semibold">Archivos ({archivos.length})</h2>
              <p className="truncate text-[0.85em] text-white/70">Orden {panelArchivos.orden} · HC {hc} · {panelArchivos.examen}</p>
            </div>
            <button onClick={cerrar} title="Cerrar (Esc)" className="rounded px-2 py-1 text-[1.2em] hover:bg-white/10">
              <FontAwesomeIcon icon={faXmark} />
            </button>
          </div>
          <div className="border-b bg-primarioClaro px-4 py-2.5">
            <div className="relative">
              <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                type="text"
                value={busquedaArchivos}
                onChange={(e) => setBusquedaArchivos(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); }}
                placeholder="Buscar por nomenclatura o nombre del archivo…"
                className="w-full rounded border border-gray-300 bg-white py-1.5 pl-9 pr-3 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[0.85em] text-gray-500">
              {term ? `${filtrados.length} de ${archivos.length} archivos` : 'Clic para abrir'}
              {puedeEliminar && ' · clic derecho para eliminar'}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto bg-gray-50 p-3">
            {filtrados.length === 0 ? (
              <p className="py-8 text-center text-gray-500">No hay archivos que coincidan con “{busquedaArchivos}”.</p>
            ) : (
              <div className="columns-1 gap-3 md:columns-2">
                {agruparArchivos(filtrados).map(({ grupo, items }) => (
                  <section key={grupo.id} className="mb-3 break-inside-avoid overflow-hidden rounded-md border border-gray-200 bg-white">
                    <h3 className="flex items-center justify-between border-b border-gray-200 bg-gray-100 px-3 py-1.5 font-semibold text-gray-700">
                      {grupo.titulo}
                      <span className="rounded-full bg-white px-2 text-[0.85em] font-semibold tabular-nums text-gray-500">{items.length}</span>
                    </h3>
                    <ul className="divide-y divide-gray-100">
                      {items.map(({ readItem, info }, i) => (
                        <li key={readItem.id ?? i}>{renderFilaArchivo(hc, readItem, info)}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Card de un examen: cabecera con orden, tipo de examen, estado, fecha e HC; debajo los datos
  // del trabajador a la izquierda y, a la derecha, archivos y correos (según permisos).
  const renderCardExamen = (dataItem, dataIndex) => {
    const resumen = resumenCorreos(dataItem);
    return (
      <article key={dataIndex} className="flex flex-col overflow-hidden rounded-lg border border-gray-300 bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-primario px-3 py-2 text-white">
          <span className="text-[1.15em] font-bold text-white">Orden {dataItem.orden}</span>
          {dataItem.examen && (
            <span className="rounded border border-sky-200 bg-sky-100 px-2 py-0.5 font-semibold text-sky-900">{dataItem.examen}</span>
          )}
          {dataItem.estado && (
            <span className={`rounded border px-2 py-0.5 font-semibold ${colorEstado(dataItem.estado)}`}>{dataItem.estado}</span>
          )}
          <span className="ml-auto flex items-center gap-3 whitespace-nowrap text-white/90">
            <span title="Fecha de examen"><FontAwesomeIcon icon={faCalendarDays} className="mr-1 text-sky-300" />{fechaDMA(dataItem.fechaExamen)}</span>
            <span title="Historia clínica" className="rounded bg-white/15 px-2 py-0.5 font-semibold text-white">HC {dataItem.historiaClinica}</span>
          </span>
        </header>

        <div className="flex flex-1 flex-col gap-3 p-3 md:flex-row">
          <dl className="grid flex-1 grid-cols-2 content-start gap-x-4 gap-y-2.5 lg:grid-cols-3">
            <Campo label="Empresa" className="col-span-2 lg:col-span-3">{dataItem.empresa}</Campo>
            <Campo label="Contrata" className="col-span-2 lg:col-span-3">{dataItem.contrata}</Campo>
            <Campo label="Cargo">{dataItem.cargo}</Campo>
            <Campo label="Área">{dataItem.area}</Campo>
            <Campo label="Grupo sanguíneo">{dataItem.grupoSanguineo}</Campo>
          </dl>

          {puedeDescargar && (
            <div className="shrink-0 md:border-l md:border-gray-200 md:pl-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className={TITULO_CAMPO}>
                  Archivos
                  {puedeEliminar && <InfoTooltip claro texto="Para eliminar un archivo, haga clic derecho sobre él. Pase el mouse para ver su nombre." />}
                </p>
                {puedeSubir && (
                  <button
                    type="button"
                    disabled={listarchivos.length === 0}
                    onClick={() => setSelectorSubida(dataItem)}
                    title="Subir archivo"
                    className={`${BOTON_BASE} bg-[#fc6b03] !gap-1 !px-2 !py-0.5 text-white hover:bg-[#e05f02]`}
                  >
                    <FontAwesomeIcon icon={faArrowUp} /> Subir
                  </button>
                )}
              </div>
              {renderArchivos(dataItem)}
            </div>
          )}

          {(puedeGestionarCorreo || puedeAutorizarCorreo) && (
            <div className="flex shrink-0 flex-col gap-3 md:border-l md:border-gray-200 md:pl-3">
              {puedeGestionarCorreo && (
                <div>
                  <p className={`mb-1.5 ${TITULO_CAMPO}`}>
                    Correos<InfoTooltip claro derecha texto="Pendientes, en cola, con error y enviados. Pase el mouse sobre cada contador para ver su nombre." />
                  </p>
                  <ContadoresCorreo dataItem={dataItem} {...resumen} />
                  {resumen.enProgreso === 0 && (
                    <button
                      type="button"
                      onClick={() => openModalCorreo(dataItem.orden, dataItem.historiaClinica)}
                      title="Agregar un correo de destino para este examen"
                      className={`${BOTON_CORREO_SUAVE} mt-1.5`}
                    >
                      <FontAwesomeIcon icon={faPlus} className="text-[0.85em]" /> Correo
                    </button>
                  )}
                </div>
              )}
              {puedeAutorizarCorreo && (
                <div>
                  <p className={`mb-1.5 ${TITULO_CAMPO}`}>Envío</p>
                  {!puedeGestionarCorreo && <ContadoresCorreo dataItem={dataItem} {...resumen} />}
                  {resumen.pendientes !== 0 ? (
                    <button
                      type="button"
                      onClick={() => enviarAutorizacionCorreo(dataItem.historiaClinica)}
                      title={`Enviar ${resumen.pendientes} correo${resumen.pendientes === 1 ? '' : 's'} pendiente${resumen.pendientes === 1 ? '' : 's'}`}
                      className={`${BOTON_CORREO_ENVIAR} ${puedeGestionarCorreo ? '' : 'mt-1.5'}`}
                    >
                      <FontAwesomeIcon icon={faPaperPlane} className="text-[0.85em]" /> Enviar ({resumen.pendientes})
                    </button>
                  ) : (
                    puedeGestionarCorreo && <p className="text-gray-400">Sin pendientes</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-gray-800/50 p-2 text-gray-800 ${TEXTO_ADAPTATIVO}`}>
      <div className="flex max-h-[95vh] w-full max-w-[1800px] flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        {/* Encabezado */}
        <div className="flex items-center justify-between bg-primario px-4 py-2.5 text-white">
          <h2 className="text-[1.05em] font-semibold">Historial Paciente</h2>
          <div className="flex items-center gap-1">
            <span className="mr-1 hidden text-[0.9em] font-semibold text-white/70 sm:inline">Mostrar como:</span>
            <div className="mr-3 flex gap-1 rounded-lg bg-black/25 p-1" role="group" aria-label="Forma de mostrar los exámenes">
              {[
                { id: 'tabla', icono: faTableList, texto: 'Tabla', ayuda: 'Una fila por examen' },
                { id: 'cards', icono: faTableCellsLarge, texto: 'Tarjetas', ayuda: 'Un recuadro por examen' },
              ].map(op => {
                const activo = vista === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setVista(op.id)}
                    aria-pressed={activo}
                    title={`${op.ayuda}${activo ? ' (vista actual)' : ''}`}
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-[0.95em] font-semibold transition ${activo ? 'bg-white text-primario shadow ring-2 ring-[#fc6b03]' : 'text-white/70 hover:bg-white/15 hover:text-white'}`}
                  >
                    <FontAwesomeIcon icon={activo ? faCheck : op.icono} /> {op.texto}
                  </button>
                );
              })}
            </div>
            <button onClick={reloadread} title="Refrescar archivos y correos" className="rounded px-2 py-1 hover:bg-white/10">
              <FontAwesomeIcon icon={faRotate} />
            </button>
            <button onClick={closeModal} title="Cerrar" className="rounded px-2 py-1 text-[1.2em] hover:bg-white/10">
              <FontAwesomeIcon icon={faXmark} />
            </button>
          </div>
        </div>

        {/* Datos del paciente */}
        <div className="grid grid-cols-1 gap-3 border-b bg-primarioClaro px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-semibold text-gray-500">DNI</p>
            <p className="font-bold">{dni}</p>
          </div>
          <div className="lg:col-span-2">
            <p className="font-semibold text-gray-500">Paciente</p>
            <p className="font-bold">{nombre}</p>
          </div>
          <div>
            <p className="font-semibold text-gray-500">Sucursal</p>
            <p className="flex items-center gap-2 font-bold">
              {sede}
              <span className={`rounded px-2 py-0.5 text-[0.8em] font-semibold ${remoto ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>
                {remoto ? 'Remoto' : 'Local'}
              </span>
            </p>
          </div>
        </div>

        {/* Historias en cards */}
        {vista === 'cards' && (
          <div className="flex-1 overflow-auto bg-gray-50 p-3">
            {loading || data.length === 0 ? (
              <p className="py-6 text-center text-gray-500">
                {loading ? 'Cargando historial...' : 'No se encontraron exámenes para este paciente'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
                {data.map((dataItem, dataIndex) => renderCardExamen(dataItem, dataIndex))}
              </div>
            )}
          </div>
        )}

        {/* Tabla de historias */}
        {vista === 'tabla' && (
        <div className="flex-1 overflow-auto px-2 py-2">
          <div className="overflow-x-auto rounded-lg border border-gray-300">
            <table className="w-full table-auto border-collapse">
              <thead className="sticky top-0 z-10 bg-primario text-white">
                <tr>
                  {puedeSubir && <th className={`${th} w-px`}>Subir</th>}
                  <th className={th}>Orden</th>
                  <th className={th}>Empresa</th>
                  <th className={th}>Contrata</th>
                  <th className={th}>Fecha examen</th>
                  <th className={th}>Examen</th>
                  <th className={th}>Estado</th>
                  <th className={th}>Cargo</th>
                  <th className={th}>Área</th>
                  <th className={th}>Grupo sanguíneo</th>
                  <th className={th}>Historia clínica</th>
                  {puedeDescargar && (
                    <th className={th}>
                      Archivos
                      {puedeEliminar && <InfoTooltip texto="Para eliminar un archivo, haga clic derecho sobre él. Pase el mouse para ver su nombre." />}
                    </th>
                  )}
                  {puedeGestionarCorreo && <th className={th}>Correos<InfoTooltip texto="Pendientes, en cola, con error y enviados. Pase el mouse sobre cada contador para ver su nombre." /></th>}
                  {puedeAutorizarCorreo && <th className={th}>Envío</th>}
                </tr>
              </thead>
              {loading || data.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={totalColumnas} className="py-6 text-center text-gray-500">
                      {loading ? 'Cargando historial...' : 'No se encontraron exámenes para este paciente'}
                    </td>
                  </tr>
                </tbody>
              ) : (
                  data.map((dataItem, dataIndex) => {
                    const resumen = resumenCorreos(dataItem);
                    // Un <tbody> por examen, con fondo alterno y resaltado al pasar el mouse.
                    const fondo = `${dataIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'} group-hover:bg-blue-50`;
                    return (
                      <tbody key={dataIndex} className="group">
                      <tr className={fondo}>
                        {puedeSubir && (
                          <td className={`${td} w-px text-center`}>
                            <button
                              type="button"
                              disabled={listarchivos.length === 0}
                              onClick={() => setSelectorSubida(dataItem)}
                              title="Subir archivo"
                              aria-label="Subir archivo"
                              className={`${BOTON_BASE} h-8 w-8 justify-center bg-[#fc6b03] !p-0 text-white hover:bg-[#e05f02]`}
                            >
                              <FontAwesomeIcon icon={faArrowUp} />
                            </button>
                          </td>
                        )}
                        <td className={`${td} font-semibold`}>{dataItem.orden}</td>
                        <td className={td}>{dataItem.empresa}</td>
                        <td className={td}>{dataItem.contrata}</td>
                        <td className={`${td} whitespace-nowrap`}>{fechaDMA(dataItem.fechaExamen)}</td>
                        <td className={td}>{dataItem.examen}</td>
                        <td className={td}>{dataItem.estado}</td>
                        <td className={td}>{dataItem.cargo}</td>
                        <td className={td}>{dataItem.area}</td>
                        <td className={`${td} text-center`}>{dataItem.grupoSanguineo}</td>
                        <td className={`${td} whitespace-nowrap`}>{dataItem.historiaClinica}</td>
                        {puedeDescargar && (
                          <td className={td}>
                            {renderArchivos(dataItem)}
                          </td>
                        )}
                        {puedeGestionarCorreo && (
                          <td className={td}>
                            <ContadoresCorreo dataItem={dataItem} {...resumen} />
                            {resumen.enProgreso === 0 && (
                              <div className="mt-1.5 flex justify-center">
                                <button
                                  type="button"
                                  onClick={() => openModalCorreo(dataItem.orden, dataItem.historiaClinica)}
                                  title="Agregar un correo de destino para este examen"
                                  className={BOTON_CORREO_SUAVE}
                                >
                                  <FontAwesomeIcon icon={faPlus} className="text-[0.85em]" /> Correo
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                        {puedeAutorizarCorreo && (
                          <td className={td}>
                            <ContadoresCorreo dataItem={dataItem} {...resumen} />
                            {resumen.pendientes !== 0 && (
                              <div className="mt-1.5 flex justify-center">
                                <button
                                  type="button"
                                  onClick={() => enviarAutorizacionCorreo(dataItem.historiaClinica)}
                                  title={`Enviar ${resumen.pendientes} correo${resumen.pendientes === 1 ? '' : 's'} pendiente${resumen.pendientes === 1 ? '' : 's'}`}
                                  className={BOTON_CORREO_ENVIAR}
                                >
                                  <FontAwesomeIcon icon={faPaperPlane} className="text-[0.85em]" /> Enviar ({resumen.pendientes})
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                      </tbody>
                    );
                  })
              )}
            </table>
          </div>
        </div>
        )}

      </div>

      {renderPanelArchivos()}
      {selectorSubida && (
        <SelectorTipoArchivo
          tipos={listarchivos}
          subidos={Array.isArray(read[selectorSubida.historiaClinica]) ? read[selectorSubida.historiaClinica] : []}
          orden={selectorSubida.orden}
          historiaClinica={selectorSubida.historiaClinica}
          onClose={() => setSelectorSubida(null)}
          onSelect={(tipo) => {
            openModalArchivos(tipo, selectorSubida.historiaClinica, selectorSubida.orden, selectorSubida.contrata);
            setSelectorSubida(null);
          }}
        />
      )}
      {modalArchivos && (
        <ModalUpload closeModal={closeModalArchivos} combinedParam={datosarc} dni={dni} user={user} token={token} reloadread={reloadread} sede={sede} />
      )}
      {modalListaCorreos && (
        <ModalListaCorreos
          open={modalListaCorreos}
          archivosList={archivosList}
          onClose={() => setModalListaCorreos(false)}
          title={datosListaCorreos.title}
          listaCorreos={datosListaCorreos.lista}
        />
      )}
      {currentFile && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-800/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-[900px] flex-col overflow-hidden rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 bg-primario px-4 py-2.5 text-white">
              <h2 className="truncate font-semibold">{currentFile.name}</h2>
              <button onClick={() => setCurrentFile(null)} title="Cerrar" className="rounded px-2 py-1 text-[1.2em] hover:bg-white/10">
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>
            <div className={`flex flex-1 items-center justify-center overflow-auto bg-gray-100 ${currentFile.vista === 'imagen' ? 'px-4 py-8' : 'p-4'}`}>
              {currentFile.vista === 'pdf' && (
                <embed src={currentFile.uri} type="application/pdf" className="h-[70vh] w-full" />
              )}
              {currentFile.vista === 'imagen' && (
                <img
                  src={currentFile.uri}
                  alt={currentFile.name}
                  className="h-auto max-h-[65vh] max-w-full rounded shadow-sm"
                  onError={() => setCurrentFile(prev => prev && { ...prev, vista: 'descarga' })}
                />
              )}
              {currentFile.vista === 'descarga' && (
                <div className="flex flex-col items-center gap-2 py-6 text-center text-gray-600">
                  <FontAwesomeIcon
                    icon={['xlsx', 'xls', 'csv'].includes(currentFile.extension) ? faFileExcel : faFile}
                    className={`text-[3em] ${['xlsx', 'xls', 'csv'].includes(currentFile.extension) ? 'text-green-600' : 'text-gray-400'}`}
                  />
                  <p className="font-semibold text-gray-700">Este archivo no se puede previsualizar</p>
                  <p>Descárgalo para abrirlo{currentFile.extension ? ` (.${currentFile.extension})` : ''}.</p>
                </div>
              )}
            </div>
            <div className="flex justify-center border-t p-3">
              <a href={currentFile.uri} download={currentFile.name} className={`${BOTON_BASE} bg-blue-600 text-white hover:bg-blue-700`}>
                <FontAwesomeIcon icon={faDownload} /> Descargar
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default Modal;
