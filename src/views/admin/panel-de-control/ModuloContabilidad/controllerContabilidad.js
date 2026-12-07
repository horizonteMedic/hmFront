import { getLista, postJson, putJson } from "../ModuloSalud/utils/apiSalud";
import * as prueba from "./datosDePrueba";

// MODO PRUEBA: el backend aún no tiene registrar, listado ni validar, así que se simulan en este navegador.
// Cuando estén desplegados, cambiar a false (y borrar datosDePrueba.js y AvisoPrueba.jsx).
export const USAR_DATOS_DE_PRUEBA = true;

export const LABORATORIOS = [{ value: "SYNLAB", label: "SynLab" }];

const BASE = "/api/v01/ct/contabilidad/ordenesExamen";

const ERROR_LOTE = "No se pudieron obtener los N° de orden automáticamente.";

// POST { documentos: [...] } -> [{ norden, dni, nombres }]; un documento con varios nordens se repite.
export const obtenerNordenPorDocumentos = async (documentos, token) => {
    const lista = await postJson(`${BASE}/nordenPorDocumentos`, { documentos }, token, ERROR_LOTE);
    if (!Array.isArray(lista)) throw new Error(ERROR_LOTE);
    return lista;
};

// GET ?filtro=<dni o nombre> -> [{ norden, dni, nombres }]
export const buscarNorden = (filtro, token) =>
    getLista(`${BASE}/buscarNorden?${new URLSearchParams({ filtro })}`, token, "No se pudo realizar la búsqueda.");

// POST con todas las órdenes del Excel (ver construirRegistro.js)
export const registrarOrdenes = async (registro, token) => {
    if (USAR_DATOS_DE_PRUEBA) return prueba.registrar(registro);
    return postJson(`${BASE}/registrar`, registro, token, "No se pudieron guardar las órdenes.");
};

// GET ?laboratorio&fechaInicio&fechaFin (yyyy-mm-dd, sobre la fecha en que se registró en el sistema)
export const listarOrdenes = async ({ laboratorio, fechaInicio, fechaFin }, token) => {
    if (USAR_DATOS_DE_PRUEBA) return prueba.listar({ laboratorio, fechaInicio, fechaFin });
    const parametros = new URLSearchParams({ laboratorio, fechaInicio, fechaFin });
    return getLista(`${BASE}/listado?${parametros}`, token, "No se pudieron obtener las órdenes.");
};

// PUT { aprobado, usuario } -> la orden actualizada
export const validarOrden = async (id, { aprobado, usuario }, token) => {
    if (USAR_DATOS_DE_PRUEBA) return prueba.validar(id, { aprobado, usuario });
    return putJson(`${BASE}/${id}/validar`, { aprobado, usuario }, token, "No se pudo guardar la validación.");
};
