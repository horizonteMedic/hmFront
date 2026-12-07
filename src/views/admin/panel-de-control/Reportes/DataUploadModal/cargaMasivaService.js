import { URLAzure } from '../../../../config/config';

// Endpoints de la carga masiva por lotes (/api/carga-masiva).
// Los errores HTTP llegan como { fecha, status, mensaje }: se lanzan como Error con ese mensaje y su status.
const BASE = `${URLAzure}/api/carga-masiva`;

async function pedir(ruta, token, { headers, ...options } = {}) {
  const res = await fetch(`${BASE}${ruta}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...headers },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.mensaje || data?.resultado?.detalle || data?.resultado?.mensaje || `Error ${res.status} del servidor`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// Arma el query string omitiendo los filtros vacíos (todos son opcionales).
const query = (params = {}) => {
  const usados = Object.entries(params).filter(([, valor]) => valor !== undefined && valor !== null && valor !== '');
  return usados.length ? `?${new URLSearchParams(usados)}` : '';
};

export const crearLote = (body, token, signal) =>
  pedir('/lotes', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

export const enviarArchivos = (loteId, archivos, ultimoEnvio, token, signal) => {
  const formData = new FormData();
  archivos.forEach((archivo) => formData.append('archivos', archivo, archivo.name));
  // Sin Content-Type: el navegador agrega el boundary del multipart
  return pedir(`/lotes/${loteId}/archivos${query({ ultimoEnvio })}`, token, { method: 'POST', body: formData, signal });
};

export const consultarLote = (loteId, token, { incluirErrores, signal } = {}) =>
  pedir(`/lotes/${loteId}${query({ incluirErrores })}`, token, { signal });

export const cerrarLote = (loteId, token) => pedir(`/lotes/${loteId}/cerrar`, token, { method: 'POST' });

// desde y hasta son obligatorios; usuario es opcional. Devuelve la lista completa, y aquí se llama
// loteId a idHistorialCarga, que es el número con el que se consulta el detalle.
export const listarHistorial = async (filtros, token, signal) => {
  const lista = await pedir(`/reporte-historial${query(filtros)}`, token, { signal });
  return lista.map((item) => ({ ...item, loteId: item.idHistorialCarga }));
};

export const listarErrores = (filtros, token, signal) => pedir(`/errores${query(filtros)}`, token, { signal });

export const detalleLote = (loteId, estado, token, signal) =>
  pedir(`/lotes/${loteId}/detalles${query({ estado })}`, token, { signal });

export const listarCodigosError = (token, signal) => pedir('/codigos-error', token, { signal });
