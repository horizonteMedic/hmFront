import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSearch, faTimes } from "@fortawesome/free-solid-svg-icons";
import CheckDni, { mismoDni } from "../CheckDni";

const EtiquetaAuto = () => (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase text-green-700">Auto</span>
);

const InfoPaciente = ({ seleccion, documentoFila }) => (
    <p className="mb-0 mt-2 text-xs text-gray-500">
        DNI {seleccion.dni}
        {mismoDni(seleccion.dni, documentoFila) && <CheckDni />} · {seleccion.nombres}
    </p>
);

// asignacion: { seleccion: {norden, dni, nombres} | null, auto: boolean, opciones: [] }
export default function CeldaNorden({ asignacion, documentoFila, cargando, soloLectura, onElegir, onBorrar, onBuscar }) {
    const { seleccion = null, auto = false, opciones = [] } = asignacion ?? {};

    if (cargando && !seleccion) return <span className="text-gray-400">Buscando...</span>;

    if (!seleccion && opciones.length === 0) {
        return (
            <button type="button" onClick={onBuscar} className="flex items-center gap-2 rounded border border-dashed border-red-400 px-3 py-1 text-red-600 hover:bg-red-50">
                <FontAwesomeIcon icon={faSearch} /> Buscar norden
            </button>
        );
    }

    const variasOpciones = opciones.length > 1;

    return (
        <div>
            <div className="flex items-center gap-2">
                {variasOpciones && !soloLectura ? (
                    <select
                        value={seleccion?.norden ?? ""}
                        onChange={(e) => onElegir(opciones.find((opcion) => String(opcion.norden) === e.target.value))}
                        aria-label="Elegir N° de orden"
                        className={`min-w-0 flex-1 rounded border px-2 py-1 ${seleccion ? "border-gray-300" : "border-red-400"}`}
                    >
                        <option value="" disabled>Elegir ({opciones.length})</option>
                        {opciones.map((opcion) => (
                            <option key={opcion.norden} value={opcion.norden}>
                                {opcion.norden} — {opcion.dni} — {opcion.nombres}
                            </option>
                        ))}
                    </select>
                ) : (
                    <strong>{seleccion.norden}</strong>
                )}
                {auto && <EtiquetaAuto />}
                {!soloLectura && (
                    <button type="button" onClick={onBorrar} aria-label="Borrar norden" title="Borrar y buscar otro" className="px-1 text-gray-400 hover:text-red-600">
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                )}
            </div>
            {seleccion && <InfoPaciente seleccion={seleccion} documentoFila={documentoFila} />}
        </div>
    );
}
