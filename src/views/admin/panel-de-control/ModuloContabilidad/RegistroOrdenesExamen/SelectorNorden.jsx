import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { esDeOtraSede, nombreSede } from "./sedes";

const ANCHO_MINIMO_LISTA = 340;

// Cada opción en 2 filas: "norden — dni" y el nombre, más la sede si no es Piérola (un <select> nativo no puede partir el texto en filas)
const Opcion2Filas = ({ opcion }) => {
    const otraSede = esDeOtraSede(opcion);
    const tachado = otraSede ? "line-through" : "";
    return (
        <>
            <span className={`block font-semibold ${tachado}`}>{opcion.norden} — {opcion.dni}</span>
            <span className={`block whitespace-normal ${tachado}`}>{opcion.nombres}</span>
            {otraSede && <span className="block text-xs font-semibold text-red-700">Otra sede: {nombreSede(opcion)}</span>}
        </>
    );
};

export default function SelectorNorden({ opciones, seleccion, onElegir }) {
    const [lista, setLista] = useState(null); // null: cerrada; { left, top, width }: abierta
    const boton = useRef(null);
    const panel = useRef(null);

    useEffect(() => {
        if (!lista) return;
        const cerrar = () => setLista(null);
        const cerrarSiEsFuera = (e) => {
            if (!panel.current?.contains(e.target) && !boton.current?.contains(e.target)) cerrar();
        };
        const cerrarConEsc = (e) => {
            if (e.key !== "Escape") return;
            cerrar();
            boton.current?.focus();
        };
        document.addEventListener("mousedown", cerrarSiEsFuera);
        document.addEventListener("keydown", cerrarConEsc);
        window.addEventListener("resize", cerrar);
        window.addEventListener("scroll", cerrar, true); // la lista es fija: si se desplaza la tabla o la página, se cierra
        return () => {
            document.removeEventListener("mousedown", cerrarSiEsFuera);
            document.removeEventListener("keydown", cerrarConEsc);
            window.removeEventListener("resize", cerrar);
            window.removeEventListener("scroll", cerrar, true);
        };
    }, [lista]);

    const alternar = () => {
        if (lista) return setLista(null);
        const caja = boton.current.getBoundingClientRect();
        const width = Math.max(caja.width, ANCHO_MINIMO_LISTA);
        setLista({ left: Math.max(8, Math.min(caja.left, window.innerWidth - width - 8)), top: caja.bottom + 4, width });
    };

    const elegir = (opcion) => {
        onElegir(opcion);
        setLista(null);
        boton.current?.focus();
    };

    return (
        <>
            <button
                ref={boton}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={Boolean(lista)}
                aria-label="Elegir N° de orden"
                onClick={alternar}
                className={`mb-2 flex w-full items-center gap-2 rounded border bg-white px-2 py-1.5 text-left text-sm ${seleccion ? "border-gray-300" : "border-red-400"}`}
            >
                <span className="min-w-0 flex-1">
                    {seleccion ? <Opcion2Filas opcion={seleccion} /> : <span className="text-gray-500">Elegir ({opciones.length})</span>}
                </span>
                <FontAwesomeIcon icon={faChevronDown} className="text-xs text-gray-400" />
            </button>

            {lista && createPortal(
                <ul
                    ref={panel}
                    role="listbox"
                    aria-label="N° de orden disponibles"
                    style={{ position: "fixed", left: lista.left, top: lista.top, width: lista.width }}
                    className="z-50 m-0 max-h-72 list-none divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white p-0 text-sm text-slate-700 shadow-lg"
                >
                    {opciones.map((opcion) => {
                        const activa = opcion.norden === seleccion?.norden && opcion.sede === seleccion?.sede;
                        return (
                            <li key={`${opcion.sede}-${opcion.norden}`} role="option" aria-selected={activa}>
                                <button
                                    type="button"
                                    onClick={() => elegir(opcion)}
                                    className={`w-full px-3 py-2 text-left hover:bg-bebe-100 ${activa ? "bg-bebe-100" : ""}`}
                                >
                                    <Opcion2Filas opcion={opcion} />
                                </button>
                            </li>
                        );
                    })}
                </ul>,
                document.body
            )}
        </>
    );
}
