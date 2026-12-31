import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck } from "@fortawesome/free-solid-svg-icons";

// true si el DNI del norden es el mismo que el documento (ya limpio) de la fila de la guía
export const mismoDni = (dniNorden, documentoFila) =>
    Boolean(documentoFila) && String(dniNorden ?? "").trim() === documentoFila;

export default function CheckDni() {
    return (
        <span role="img" aria-label="El DNI coincide" title="El DNI coincide" className="ml-1 text-emerald-600">
            <FontAwesomeIcon icon={faCircleCheck} />
        </span>
    );
}
