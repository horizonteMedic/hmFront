import { useEffect, useState } from "react";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { buscarNorden, listarSedes } from "../controllerContabilidad";
import { AvisoOtraSede, esDeOtraSede, nombreSede } from "./sedes";

const ESPERA_BUSQUEDA_MS = 400;
const SIN_BUSCAR = { cargando: false, resultados: null, error: "" };

// Se busca por una sola de las dos opciones: el backend no acepta ambas a la vez
const MODOS = {
    filtro: { etiqueta: "DNI o nombre", placeholder: "DNI o parte del nombre", minimo: 3, ayuda: "Escriba al menos 3 caracteres." },
    norden: { etiqueta: "N° de orden", placeholder: "N° de orden", minimo: 1, ayuda: "Escriba el N° de orden." },
};
const MAXIMO_DIGITOS_NORDEN = 9; // el backend lo recibe como entero de 32 bits

// Búsqueda manual de un norden por DNI o nombre, o por N° de orden; se elige uno solo.
export default function ModalBuscarNorden({ fila, token, onSeleccionar, onClose }) {
    const [modo, setModo] = useState("filtro");
    const [textos, setTextos] = useState({ filtro: fila.documentoLimpio || fila.paciente, norden: "" });
    const [sede, setSede] = useState(""); // "": todas
    const [sedes, setSedes] = useState([]);
    const [estado, setEstado] = useState(SIN_BUSCAR);

    const { placeholder, minimo, ayuda } = MODOS[modo];
    const texto = textos[modo].trim();
    const incompleto = texto.length < minimo;

    useEffect(() => {
        let vigente = true;
        listarSedes(token)
            .then((lista) => vigente && setSedes(lista))
            .catch(() => {}); // sin la lista se sigue buscando en todas las sedes
        return () => {
            vigente = false;
        };
    }, [token]);

    useEffect(() => {
        if (incompleto) {
            setEstado(SIN_BUSCAR);
            return;
        }
        let vigente = true; // una respuesta vieja nunca pisa a una más nueva
        setEstado({ cargando: true, resultados: null, error: "" });
        const temporizador = setTimeout(async () => {
            try {
                const resultados = await buscarNorden({ [modo]: texto, sede }, token);
                if (vigente) setEstado({ cargando: false, resultados, error: "" });
            } catch {
                if (vigente) setEstado({ cargando: false, resultados: null, error: "No se pudo realizar la búsqueda." });
            }
        }, ESPERA_BUSQUEDA_MS);
        return () => {
            vigente = false;
            clearTimeout(temporizador);
        };
    }, [modo, texto, incompleto, sede, token]);

    const escribir = (valor) =>
        setTextos((previos) => ({
            ...previos,
            [modo]: modo === "norden" ? valor.replace(/\D/g, "").slice(0, MAXIMO_DIGITOS_NORDEN) : valor,
        }));

    const { cargando, resultados, error } = estado;

    return (
        <ModalBase title="Buscar N° de orden" onClose={onClose} maxWidth="max-w-2xl">
            <p className="mb-2 text-sm text-gray-600">
                Excel: <strong>{fila.paciente || "Sin nombre"}</strong> · Documento: {fila.documento || "sin documento"}
            </p>
            <fieldset className="mb-2 flex flex-wrap gap-4 text-sm">
                <legend className="sr-only">Buscar por</legend>
                {Object.entries(MODOS).map(([valor, { etiqueta }]) => (
                    <label key={valor} className="flex cursor-pointer items-center gap-2">
                        <input type="radio" name="modoBusquedaNorden" checked={modo === valor} onChange={() => setModo(valor)} />
                        {etiqueta}
                    </label>
                ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
                <input
                    autoFocus
                    value={textos[modo]}
                    onChange={(e) => escribir(e.target.value)}
                    inputMode={modo === "norden" ? "numeric" : undefined}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    className="min-w-[14rem] flex-1 rounded border border-gray-300 px-3 py-2"
                />
                <select value={sede} onChange={(e) => setSede(e.target.value)} aria-label="Sede" className="rounded border border-gray-300 px-3 py-2">
                    <option value="">Todas las sedes</option>
                    {sedes.map(({ codigoSede, nombreSede: nombre }) => (
                        <option key={codigoSede} value={codigoSede}>{nombre}</option>
                    ))}
                </select>
            </div>

            <div className="mt-3 min-h-[8rem] text-sm">
                {incompleto && <p className="text-gray-500">{ayuda}</p>}
                {cargando && <p className="text-gray-500">Buscando...</p>}
                {error && <p className="text-red-600">{error}</p>}
                {resultados?.length === 0 && <p className="text-gray-500">Sin resultados.</p>}
                {resultados?.length > 0 && (
                    <ul className="divide-y rounded border">
                        {resultados.map((opcion) => {
                            const otraSede = esDeOtraSede(opcion);
                            return (
                                <li key={`${opcion.sede}-${opcion.norden}`}>
                                    <button type="button" onClick={() => onSeleccionar(opcion)} className="w-full px-3 py-2 text-left hover:bg-orange-50">
                                        <span className={`flex flex-wrap gap-x-4 ${otraSede ? "text-gray-500 line-through" : ""}`}>
                                            <strong>N° {opcion.norden}</strong>
                                            <span>DNI {opcion.dni}</span>
                                            <span>{opcion.nombres}</span>
                                            {!otraSede && nombreSede(opcion) && <span className="text-gray-500">{nombreSede(opcion)}</span>}
                                        </span>
                                        {otraSede && <AvisoOtraSede orden={opcion} />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </ModalBase>
    );
}
