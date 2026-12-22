import { getLista, postJson, putJson } from "../ModuloSalud/utils/apiSalud";

export const LABORATORIOS = [{ value: "SYNLAB", label: "SynLab" }];

const BASE = "/api/v01/ct/contabilidad/ordenesExamen";

const ERROR_LOTE = "No se pudieron obtener los N° de orden automáticamente.";

// POST { documentos: [...] } -> [{ norden, dni, nombres }]; un documento con varios nordens se repite.
export const obtenerNordenPorDocumentos = async (documentos, token) => {
    const lista = await postJson(`${BASE}/nordenPorDocumentos`, { documentos }, token, ERROR_LOTE);
    if (!Array.isArray(lista)) throw new Error(ERROR_LOTE);
    return lista;
};

// GET ?filtro=<dni o nombre> -> [{ norden, dni, nombres }] (hasta 50)
export const buscarNorden = (filtro, token) =>
    getLista(`${BASE}/buscarNorden?${new URLSearchParams({ filtro })}`, token, "No se pudo realizar la búsqueda.");

// POST con todas las órdenes del Excel (ver construirRegistro.js) -> { registradas }
export const registrarOrdenes = (registro, token) =>
    postJson(`${BASE}/registrar`, registro, token, "No se pudieron guardar las órdenes.");

// GET ?laboratorio&fechaInicio&fechaFin (yyyy-mm-dd, sobre la fecha en que se registró en el sistema)
export const listarOrdenes = ({ laboratorio, fechaInicio, fechaFin }, token) =>
    getLista(`${BASE}/listado?${new URLSearchParams({ laboratorio, fechaInicio, fechaFin })}`, token, "No se pudieron obtener las órdenes.");

// PUT { aprobado, usuario } -> la orden actualizada. Solo se puede validar una orden PENDIENTE (si no, 409).
export const validarOrden = (id, { aprobado, usuario }, token) =>
    putJson(`${BASE}/${id}/validar`, { aprobado, usuario }, token, "No se pudo guardar la validación. Puede que la orden ya esté validada.");

// PUT con los datos de pago (reemplaza el pago anterior de la orden) -> la orden actualizada, con su `pago`.
export const registrarPago = (id, pago, token) =>
    putJson(`${BASE}/${id}/pago`, pago, token, "No se pudo registrar el pago.");
