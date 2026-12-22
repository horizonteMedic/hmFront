import { URLAzure } from "../../config/config";
import { errorDeRespuesta, getJson, getLista, postJson } from "../../admin/panel-de-control/ModuloSalud/utils/apiSalud";

const BASE = "/api/v01/ct/contabilidad/tarifaLaboratorio";
const ERROR_BUSQUEDA = "No se pudo consultar el tarifario.";

export const MAX_SUGERENCIAS = 30;
export const MIN_LETRAS = 2;

// -------- Favoritos del usuario (compartidos entre Contabilidad y Laboratorio). --------

export const obtenerFavoritos = (token) => getLista(`${BASE}/favoritos`, token, "No se pudieron obtener los favoritos.");

// PUT marca y DELETE quita; ninguno lleva cuerpo.
const cambiarFavorito = async (metodo, codigo, token) => {
    const res = await fetch(`${URLAzure}${BASE}/favoritos/${encodeURIComponent(codigo)}`, { method: metodo, headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw await errorDeRespuesta(res, "No se pudo actualizar el favorito.");
};

export const agregarFavorito = (codigo, token) => cambiarFavorito("PUT", codigo, token);
export const quitarFavorito = (codigo, token) => cambiarFavorito("DELETE", codigo, token);

// -------- Contabilidad: incluye el precio del laboratorio (costo). No usar fuera de ese módulo. --------

// { items, pagina, tamano, total, totalPaginas, busquedaAmpliada, mensaje }. Los filtros vacíos no se envían.
export const buscarTarifas = async (filtros, token) => {
    const params = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => String(valor ?? "").trim() !== ""));
    const pagina = await getJson(`${BASE}/buscar?${params}`, token, ERROR_BUSQUEDA);
    if (!Array.isArray(pagina?.items)) throw new Error(ERROR_BUSQUEDA);
    return pagina;
};

export const obtenerRangos = (token) => getLista(`${BASE}/rangos`, token, "No se pudieron obtener los rangos.");

// { totalAnalisis, totalRangos, cargadoEn }
export const recargarTarifa = (token) => postJson(`${BASE}/cache/recargar`, {}, token, "No se pudo actualizar la tarifa.");

// -------- Laboratorio: solo código, análisis y precio final para el cliente. --------

export const sugerirTarifas = (texto, token) =>
    getLista(`${BASE}/sugerencias?${new URLSearchParams({ texto, limite: MAX_SUGERENCIAS })}`, token, ERROR_BUSQUEDA);
