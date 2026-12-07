import { USAR_DATOS_DE_PRUEBA } from "./controllerContabilidad";
import { borrarDatosDePrueba } from "./datosDePrueba";

export default function AvisoPrueba({ onBorrado }) {
    if (!USAR_DATOS_DE_PRUEBA) return null;

    return (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <span><strong>Modo prueba:</strong> los N° de orden son reales, pero el guardado y la validación se simulan en este navegador.</span>
            <button type="button" onClick={() => { borrarDatosDePrueba(); onBorrado?.(); }} className="font-bold underline">
                Borrar datos de prueba
            </button>
        </div>
    );
}
