// Reglas de la carga masiva que se validan en el front antes de enviar.
export const EXTENSIONES_PERMITIDAS = ['pdf', 'jpg', 'jpeg', 'png', 'xlsx'];
export const MAX_MB_ARCHIVO = 20;
export const MAX_ARCHIVOS_POR_ENVIO = 50;
// El backend de pruebas devolvió 502 con envíos de 27 MB y 79 MB, por eso cada grupo se mantiene pequeño.
// Un archivo más pesado que este tope viaja solo.
const MAX_MB_POR_ENVIO = 10;
export const SERVIDOR = 'AZURE';
export const SEDE_POR_DEFECTO = 'T-NP';

const MB = 1024 * 1024;
// Archivos que crea el sistema operativo dentro de las carpetas
const ARCHIVOS_DE_SISTEMA = ['desktop.ini', 'thumbs.db', '.ds_store'];

const motivoDeRechazo = (file) => {
  const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
  if (!EXTENSIONES_PERMITIDAS.includes(extension)) return 'Formato no permitido';
  if (file.size === 0) return 'Archivo vacío';
  if (file.size > MAX_MB_ARCHIVO * MB) return `Supera los ${MAX_MB_ARCHIVO} MB`;
  return null;
};

export const clasificarArchivos = (fileList) =>
  Array.from(fileList)
    // "~$..." es el temporal que deja Excel mientras el libro está abierto
    .filter((file) => !ARCHIVOS_DE_SISTEMA.includes(file.name.toLowerCase()) && !file.name.startsWith('~$'))
    .map((file, index) => ({
      orden: index + 1,
      file,
      nombre: file.name,
      tamanio: file.size,
      motivo: motivoDeRechazo(file),
    }));

export const agruparEnEnvios = (archivos) => {
  const grupos = [];
  let grupo = [];
  let peso = 0;
  archivos.forEach((archivo) => {
    const lleno = grupo.length === MAX_ARCHIVOS_POR_ENVIO || peso + archivo.size > MAX_MB_POR_ENVIO * MB;
    if (grupo.length && lleno) {
      grupos.push(grupo);
      grupo = [];
      peso = 0;
    }
    grupo.push(archivo);
    peso += archivo.size;
  });
  if (grupo.length) grupos.push(grupo);
  return grupos;
};

// Errores del lote más los rechazos inmediatos que el lote no haya devuelto.
export const unirErrores = (erroresLote = [], rechazos = []) => {
  const nombres = new Set(erroresLote.map((e) => e.nombreArchivo));
  return [...erroresLote, ...rechazos.filter((r) => !nombres.has(r.nombreArchivo))];
};

export const ESTADOS_LOTE = {
  EN_PROCESO: { label: 'En proceso', clase: 'bg-blue-100 text-blue-700' },
  COMPLETADO: { label: 'Completado', clase: 'bg-green-100 text-green-700' },
  COMPLETADO_CON_ERRORES: { label: 'Completado con errores', clase: 'bg-orange-100 text-orange-700' },
  FALLIDO: { label: 'Fallido', clase: 'bg-red-100 text-red-700' },
  INTERRUMPIDO: { label: 'Interrumpido', clase: 'bg-red-100 text-red-700' },
};

export const ESTADOS_DETALLE = {
  OK: { label: 'Correcto', clase: 'bg-green-100 text-green-700' },
  ERROR: { label: 'Error', clase: 'bg-red-100 text-red-700' },
  PENDIENTE: { label: 'Pendiente', clase: 'bg-gray-200 text-gray-700' },
};

export const ACCIONES = { CREADO: 'Creado', ACTUALIZADO: 'Actualizado' };

// El backend manda las fechas en UTC pero sin indicarlo; sin la "Z" se leerían como hora local (5 horas de más).
const TIENE_ZONA = /(Z|[+-]\d{2}:?\d{2})$/;

export const formatearFechaHora = (valor) => {
  if (!valor) return '—';
  const fecha = new Date(TIENE_ZONA.test(valor) ? valor : `${valor}Z`);
  return fecha.toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'medium' });
};

// El historial manda la fecha y la hora separadas ("2026-12-07" y "7:14:20 PM"), también en UTC.
export const formatearFechaYHora = (fecha, hora) => {
  const partes = String(hora ?? '').match(/^(\d{1,2}):(\d{2}):(\d{2})\s*([AP])/i);
  if (!fecha || !partes) return [fecha, hora].filter(Boolean).join(' ') || '—';
  const [, h, minutos, segundos, meridiano] = partes;
  const hora24 = (Number(h) % 12) + (meridiano.toUpperCase() === 'P' ? 12 : 0);
  return formatearFechaHora(`${fecha}T${String(hora24).padStart(2, '0')}:${minutos}:${segundos}`);
};
