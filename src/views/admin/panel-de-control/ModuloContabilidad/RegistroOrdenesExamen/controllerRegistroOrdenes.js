import { getLista, postJson } from "../../ModuloSalud/utils/apiSalud";

// Contrato que debe cumplir el backend. En ambos endpoints cada elemento es { norden, dni, nombres }.
const URL_NORDEN_POR_DOCUMENTOS = "/api/v01/ct/contabilidad/ordenesExamen/nordenPorDocumentos";
const URL_BUSCAR_NORDEN = "/api/v01/ct/contabilidad/ordenesExamen/buscarNorden";

const ERROR_LOTE = "No se pudieron obtener los N° de orden automáticamente.";

// POST { documentos: ["48169251", ...] } -> lista plana; un documento con varios nordens se repite.
export const obtenerNordenPorDocumentos = async (documentos, token) => {
    const lista = await postJson(URL_NORDEN_POR_DOCUMENTOS, { documentos }, token, ERROR_LOTE);
    if (!Array.isArray(lista)) throw new Error(ERROR_LOTE);
    return lista;
};

// GET ?filtro=<dni o nombre>
export const buscarNorden = (filtro, token) =>
    getLista(`${URL_BUSCAR_NORDEN}?${new URLSearchParams({ filtro })}`, token, "No se pudo realizar la búsqueda.");
