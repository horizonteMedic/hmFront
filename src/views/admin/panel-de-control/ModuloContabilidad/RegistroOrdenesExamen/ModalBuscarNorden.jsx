import { useEffect, useState } from "react";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { buscarNorden } from "../controllerContabilidad";

const MINIMO_CARACTERES = 3;
const ESPERA_BUSQUEDA_MS = 400;

// Búsqueda manual de un norden por DNI o nombre; se elige uno solo.
export default function ModalBuscarNorden({ fila, token, onSeleccionar, onClose }) {
    const [filtro, setFiltro] = useState(fila.documentoLimpio || fila.paciente);
    const [estado, setEstado] = useState({ cargando: false, resultados: null, error: "" });

    useEffect(() => {
        const texto = filtro.trim();
        if (texto.length < MINIMO_CARACTERES) {
            setEstado({ cargando: false, resultados: null, error: "" });
            return;
        }
        let vigente = true; // una respuesta vieja nunca pisa a una más nueva
        setEstado({ cargando: true, resultados: null, error: "" });
        const temporizador = setTimeout(async () => {
            try {
                const resultados = await buscarNorden(texto, token);
                if (vigente) setEstado({ cargando: false, resultados, error: "" });
            } catch {
                if (vigente) setEstado({ cargando: false, resultados: null, error: "No se pudo realizar la búsqueda." });
            }
        }, ESPERA_BUSQUEDA_MS);
        return () => {
            vigente = false;
            clearTimeout(temporizador);
        };
    }, [filtro, token]);

    const { cargando, resultados, error } = estado;

    return (
        <ModalBase title="Buscar N° de orden" onClose={onClose} maxWidth="max-w-2xl">
            <p className="mb-2 text-sm text-gray-600">
                Excel: <strong>{fila.paciente || "Sin nombre"}</strong> · Documento: {fila.documento || "sin documento"}
            </p>
            <input
                autoFocus
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                placeholder="DNI o nombre del paciente"
                aria-label="DNI o nombre del paciente"
                className="w-full rounded border border-gray-300 px-3 py-2"
            />

            <div className="mt-3 min-h-[8rem] text-sm">
                {filtro.trim().length < MINIMO_CARACTERES && <p className="text-gray-500">Escriba al menos {MINIMO_CARACTERES} caracteres.</p>}
                {cargando && <p className="text-gray-500">Buscando...</p>}
                {error && <p className="text-red-600">{error}</p>}
                {resultados?.length === 0 && <p className="text-gray-500">Sin resultados. Las órdenes de Huamachuco no se muestran.</p>}
                {resultados?.length > 0 && (
                    <ul className="divide-y rounded border">
                        {resultados.map((opcion) => (
                            <li key={opcion.norden}>
                                <button type="button" onClick={() => onSeleccionar(opcion)} className="flex w-full flex-wrap gap-x-4 px-3 py-2 text-left hover:bg-orange-50">
                                    <strong>N° {opcion.norden}</strong>
                                    <span>DNI {opcion.dni}</span>
                                    <span>{opcion.nombres}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </ModalBase>
    );
}
