import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { subirPdfGuia } from "../controllerContabilidad";
import { esPdf, guiaDeArchivo, procesarEnParalelo } from "../guias";

const BOTON = "rounded px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

const ESTADOS = {
    LISTO: { label: "Listo para subir", color: "text-slate-500" },
    SUBIENDO: { label: "Subiendo...", color: "text-bebe-700" },
    SUBIDO: { label: "Subido", color: "text-emerald-700" },
};

// Problema que impide subir el archivo; "" si se puede subir
const problemaDe = (item, items, guiasBloqueadas) => {
    if (!esPdf(item.archivo)) return "No es un PDF.";
    if (!item.guia) return "El nombre no contiene la guía (ej. CREF-1777933).";
    if (guiasBloqueadas.has(item.guia)) return "La guía ya tiene una orden aprobada.";
    if (items.some((otro) => otro !== item && otro.guia === item.guia && esPdf(otro.archivo))) return "Hay más de un archivo para esta guía: deje solo uno.";
    return "";
};

const aItem = (archivo, error = "") => ({ id: crypto.randomUUID(), archivo, guia: guiaDeArchivo(archivo.name), estado: "LISTO", error });

// Subida masiva: la guía de cada PDF se toma del nombre del archivo.
// guiasBloqueadas: Set con las guías del listado que ya no admiten cambios; onSubida(guia): se llama por cada PDF subido.
// iniciales: [{ archivo, error }] con los que abre la lista, para reintentar los que fallaron en otra pantalla.
export default function ModalSubirGuias({ laboratorio, token, guiasBloqueadas, iniciales = [], onSubida, onClose }) {
    const [items, setItems] = useState(() => iniciales.map(({ archivo, error }) => aItem(archivo, error))); // { id, archivo, guia, estado, error }
    const [subiendo, setSubiendo] = useState(false);

    const porSubir = items.filter((item) => item.estado !== "SUBIDO" && !problemaDe(item, items, guiasBloqueadas));
    const subidos = items.filter((item) => item.estado === "SUBIDO").length;

    const agregar = (event) => {
        const nuevos = [...event.target.files].map((archivo) => aItem(archivo));
        event.target.value = ""; // permite volver a elegir el mismo archivo
        setItems((previos) => [...previos, ...nuevos]);
    };

    const quitar = (id) => setItems((previos) => previos.filter((item) => item.id !== id));
    const actualizar = (id, cambios) => setItems((previos) => previos.map((item) => (item.id === id ? { ...item, ...cambios } : item)));

    const subir = async () => {
        setSubiendo(true);
        // Un archivo que falla no detiene a los demás
        await procesarEnParalelo(porSubir, async (item) => {
            actualizar(item.id, { estado: "SUBIENDO", error: "" });
            try {
                await subirPdfGuia({ laboratorio, guia: item.guia, archivo: item.archivo }, token);
                actualizar(item.id, { estado: "SUBIDO" });
                onSubida?.(item.guia);
            } catch (error) {
                actualizar(item.id, { estado: "LISTO", error: error.message });
            }
        });
        setSubiendo(false);
    };

    const cerrar = () => !subiendo && onClose();

    return (
        <ModalBase
            title="Subir PDF de guías"
            onClose={cerrar}
            maxWidth="max-w-3xl"
            footer={
                <>
                    <button type="button" onClick={cerrar} disabled={subiendo} className={`${BOTON} bg-gray-200 text-gray-700`}>Cerrar</button>
                    <button type="button" onClick={subir} disabled={subiendo || !porSubir.length} className={`${BOTON} bg-primario text-white`}>
                        {subiendo ? "Subiendo..." : `Subir (${porSubir.length})`}
                    </button>
                </>
            }
        >
            <p className="mb-3 text-sm text-gray-600">
                El nombre de cada archivo debe contener el número de guía, por ejemplo <strong>CREF-1777933.pdf</strong>.
                Si la guía ya tiene un PDF, se reemplaza. No se puede subir si la guía ya tiene una orden aprobada.
            </p>
            <label className={`inline-block rounded border border-dashed border-bebe-400 px-4 py-2 text-sm font-semibold text-bebe-800 focus-within:ring-2 ${subiendo ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-bebe-50"}`}>
                Elegir archivos PDF
                <input type="file" accept=".pdf,application/pdf" multiple disabled={subiendo} onChange={agregar} className="sr-only" />
            </label>

            {items.length > 0 && (
                <>
                    <p className="mb-2 mt-4 text-sm text-gray-500" aria-live="polite">{subidos} de {items.length} subidos</p>
                    <ul className="m-0 list-none divide-y rounded border p-0 text-sm">
                        {items.map((item) => {
                            const error = item.estado === "LISTO" ? problemaDe(item, items, guiasBloqueadas) || item.error : "";
                            const estado = ESTADOS[item.estado];
                            return (
                                <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                                    <div className="min-w-0 flex-1">
                                        <strong className="block">{item.guia ?? "Sin guía"}</strong>
                                        <span className="block truncate text-xs text-gray-500" title={item.archivo.name}>{item.archivo.name}</span>
                                    </div>
                                    <span className={`max-w-[50%] text-right text-xs font-semibold ${error ? "text-red-600" : estado.color}`}>{error || estado.label}</span>
                                    {item.estado !== "SUBIDO" && (
                                        <button type="button" disabled={subiendo} onClick={() => quitar(item.id)} title="Quitar de la lista" aria-label={`Quitar ${item.archivo.name}`} className="px-1 text-gray-400 hover:text-red-600 disabled:opacity-40">
                                            <FontAwesomeIcon icon={faTrash} />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
        </ModalBase>
    );
}
