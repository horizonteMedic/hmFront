import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";

const CODIGO_PIEROLA = "T-NP";

const sinTildes = (texto) => String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// true si la orden { sede, sedeNombre } es de una sede distinta a Piérola.
// Sin datos de sede no se puede afirmar, así que no se marca.
export const esDeOtraSede = (orden) => {
    const datos = [orden?.sede, orden?.sedeNombre].filter(Boolean);
    return datos.length > 0 && !datos.some((dato) => String(dato).trim() === CODIGO_PIEROLA || sinTildes(dato).includes("pierola"));
};

export const nombreSede = (orden) => orden?.sedeNombre || orden?.sede || "";

export function AvisoOtraSede({ orden }) {
    return (
        <span className="mt-1 block text-xs font-semibold text-red-700">
            <FontAwesomeIcon icon={faTriangleExclamation} className="mr-1" />
            Se tiene que eliminar la guía: no es de la sede de Piérola ({nombreSede(orden)}).
        </span>
    );
}
