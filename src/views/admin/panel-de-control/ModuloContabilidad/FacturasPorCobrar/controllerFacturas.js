import { URLAzure } from "../../../../config/config";
import { errorDeRespuesta, getLista, mensajeDeError, postJson } from "../../ModuloSalud/utils/apiSalud";

// El contrato de estos endpoints está en ENDPOINTS.md
const BASE = "/api/v01/ct/contabilidad/facturas";

const pedir = async (ruta, opciones, token, mensajeError) => {
    try {
        const res = await fetch(`${URLAzure}${BASE}${ruta}`, { ...opciones, headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw await errorDeRespuesta(res, mensajeError(res.status));
        return res;
    } catch (error) {
        throw new Error(mensajeDeError(error, mensajeError()));
    }
};

// Las pendientes se traen todas; las pagadas, por rango de fecha de emisión (yyyy-mm-dd)
export const listarFacturas = async ({ estado, fechaInicio, fechaFin }, token) => {
    const error = "No se pudieron obtener las facturas.";
    const params = new URLSearchParams(estado === "PAGADA" ? { estado, fechaInicio, fechaFin } : { estado });
    const res = await pedir(`/listado?${params}`, {}, token, () => error);
    const lista = await res.json().catch(() => null);
    if (!Array.isArray(lista)) throw new Error(error);
    return lista;
};

const ERRORES_REGISTRO = {
    400: "El PDF o los datos de la factura no son válidos.",
    409: "Esta factura ya está registrada.",
};

// POST multipart: la factura y su PDF se guardan juntos o no se guarda nada
export const registrarFactura = async (datos, archivo, token) => {
    const body = new FormData();
    body.append("datos", new Blob([JSON.stringify(datos)], { type: "application/json" }));
    body.append("archivo", archivo);
    await pedir("/registrar", { method: "POST", body }, token, (status) => ERRORES_REGISTRO[status] ?? "No se pudo guardar la factura.");
};

export const obtenerPdfFactura = async (id, token) => {
    const res = await pedir(`/${id}/pdf`, {}, token, () => "No se pudo obtener el PDF.");
    return new Blob([await res.arrayBuffer()], { type: "application/pdf" });
};

export const registrarCobro = (id, numeroCuota, pago, token) =>
    postJson(`${BASE}/${id}/cuotas/${numeroCuota}/pago`, pago, token, "No se pudo registrar el pago.");

// -> [{ ruc, razonSocial, tipo }] con las empresas y contratas registradas
export const listarClientes = async (token) => {
    const pedirTipo = async (tipo) => {
        const lista = await getLista(`/api/v01/ct/sistemaArchivos/listadoEmpresasOcontratas/${tipo}`, token, "No se pudieron obtener las empresas y contratas.");
        // Sin RUC no se puede asociar una factura
        return lista.map(({ ruc, razonSocial }) => ({ ruc: String(ruc ?? "").trim(), razonSocial: razonSocial ?? "", tipo })).filter(({ ruc }) => ruc);
    };
    return (await Promise.all(["EMPRESA", "CONTRATA"].map(pedirTipo))).flat();
};
