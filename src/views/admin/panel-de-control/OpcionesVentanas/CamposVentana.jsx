import { useMemo } from "react";
import { obtenerDescendientes, rutaCompleta } from "./arbolUtils";

export const claseCampo =
    "w-full rounded-lg border border-slate-300 bg-white px-[12px] py-[9px] text-[13px] text-slate-800 focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/20";
export const claseEtiqueta = "mb-[5px] block text-[12px] font-semibold text-slate-600";

/** Campos compartidos por el alta y la edición de una ventana. */
export default function CamposVentana({ valores, onCambiar, ventanas, idPropio = null, errorNombre, avisoNombre, prefijo }) {
    const padres = useMemo(() => {
        const excluidas = new Set(idPropio ? [idPropio, ...obtenerDescendientes(idPropio, ventanas).map((v) => v.id)] : []);
        return ventanas
            .filter((v) => !excluidas.has(v.id))
            .map((v) => ({ id: v.id, ruta: rutaCompleta(v, ventanas) }))
            .sort((a, b) => a.ruta.localeCompare(b.ruta));
    }, [ventanas, idPropio]);

    return (
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
            <div>
                <label htmlFor={`${prefijo}-nombre`} className={claseEtiqueta}>Nombre</label>
                <input
                    id={`${prefijo}-nombre`}
                    value={valores.nombre}
                    maxLength={100}
                    onChange={(e) => onCambiar("nombre", e.target.value)}
                    aria-invalid={Boolean(errorNombre)}
                    className={`${claseCampo} ${errorNombre ? "ring-2 ring-red-500" : ""}`}
                />
                {errorNombre && <p className="mt-[5px] text-[12px] text-red-600">{errorNombre}</p>}
                {!errorNombre && avisoNombre && <p className="mt-[5px] text-[12px] text-amber-700">{avisoNombre}</p>}
            </div>
            <div>
                <label htmlFor={`${prefijo}-ruta`} className={claseEtiqueta}>Ruta (opcional)</label>
                <input
                    id={`${prefijo}-ruta`}
                    value={valores.rutaVista ?? ""}
                    onChange={(e) => onCambiar("rutaVista", e.target.value)}
                    placeholder="/mi-ventana"
                    className={`${claseCampo} font-mono`}
                />
            </div>
            <div className="md:col-span-2">
                <label htmlFor={`${prefijo}-padre`} className={claseEtiqueta}>Ubicación</label>
                <select
                    id={`${prefijo}-padre`}
                    value={valores.idPadre ?? ""}
                    onChange={(e) => onCambiar("idPadre", e.target.value === "" ? null : Number(e.target.value))}
                    className={claseCampo}
                >
                    <option value="">Raíz del sistema</option>
                    {padres.map((p) => <option key={p.id} value={p.id}>{p.ruta}</option>)}
                </select>
            </div>
            <div className="md:col-span-2">
                <label htmlFor={`${prefijo}-descripcion`} className={claseEtiqueta}>Descripción (opcional)</label>
                <textarea
                    id={`${prefijo}-descripcion`}
                    rows={3}
                    value={valores.descripcion ?? ""}
                    onChange={(e) => onCambiar("descripcion", e.target.value)}
                    className={`${claseCampo} resize-none`}
                />
            </div>
            <label className="flex w-fit cursor-pointer items-center gap-[10px] text-[13px] text-slate-700 md:col-span-2">
                <input
                    type="checkbox"
                    checked={valores.estado}
                    onChange={(e) => onCambiar("estado", e.target.checked)}
                    className="h-[16px] w-[16px] accent-[#233245]"
                />
                Ventana habilitada
            </label>
        </div>
    );
}
