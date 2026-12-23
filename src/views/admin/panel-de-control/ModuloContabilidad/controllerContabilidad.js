import { URLAzure } from "../../../config/config";
import { errorDeRespuesta, getLista, mensajeDeError, postJson, putJson } from "../ModuloSalud/utils/apiSalud";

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

// PUT con los datos de pago -> la orden actualizada, con su `pago`.
// Reemplaza el pago anterior, salvo que la orden o su guía ya esté aprobada (409).
export const registrarPago = (id, pago, token) =>
    putJson(`${BASE}/${id}/pago`, pago, token, "No se pudo registrar el pago.");

const pedirPdfGuia = async ({ laboratorio, guia }, opciones, token, mensajeError) => {
    try {
        const res = await fetch(`${URLAzure}${BASE}/guias/pdf?${new URLSearchParams({ laboratorio, guia })}`, {
            ...opciones,
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw await errorDeRespuesta(res, mensajeError(res.status));
        return res;
    } catch (error) {
        throw new Error(mensajeDeError(error, mensajeError()));
    }
};

const ERRORES_SUBIDA = {
    400: "El archivo no es un PDF válido.",
    404: "La guía no está registrada.",
    409: "La guía ya está aprobada.",
};

// PUT multipart (campo `archivo`): un PDF por guía, reemplaza al anterior. No se permite si la guía está aprobada (409).
export const subirPdfGuia = async ({ laboratorio, guia, archivo }, token) => {
    const body = new FormData();
    body.append("archivo", archivo);
    await pedirPdfGuia({ laboratorio, guia }, { method: "PUT", body }, token, (status) => ERRORES_SUBIDA[status] ?? "No se pudo subir el PDF.");
};

// GET -> Blob con el PDF de la guía
export const obtenerPdfGuia = async ({ laboratorio, guia }, token) => {
    const res = await pedirPdfGuia({ laboratorio, guia }, {}, token, (status) => (status === 404 ? "Esta guía todavía no tiene un PDF." : "No se pudo obtener el PDF."));
    return new Blob([await res.arrayBuffer()], { type: "application/pdf" });
};
