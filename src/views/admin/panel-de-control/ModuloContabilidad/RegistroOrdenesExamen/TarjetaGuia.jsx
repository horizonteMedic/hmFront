import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faFileInvoice } from "@fortawesome/free-solid-svg-icons";
import { COLUMNAS } from "./leerExcel";

// Datos comunes a toda la guía: van en la cabecera de la tarjeta y no se repiten por fila
const EN_CABECERA = ["cliente", "guia", "fechaRegistro", "cantidadPaciente"];
const COLUMNAS_FILA = COLUMNAS.filter((columna) => !EN_CABECERA.includes(columna.key));
const MONTOS = ["subTotal", "igv", "total", "monto"];

const Dato = ({ titulo, valor }) => (
    <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">{titulo}</p>
        <p className="text-sm font-medium text-slate-700">{valor || "—"}</p>
    </div>
);

export default function TarjetaGuia({ guia, filas, sinNorden, renderNorden }) {
    const [primera] = filas;
    const completa = sinNorden === 0;

    return (
        <section aria-label={`Guía ${guia}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-white px-4 py-3">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                        <FontAwesomeIcon icon={faFileInvoice} />
                    </span>
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">Guía</p>
                        <h3 className="m-0 text-base font-bold text-indigo-950">{guia || "Sin número"}</h3>
                    </div>
                </div>
                <Dato titulo="Cliente" valor={primera.cliente} />
                <Dato titulo="Fecha Registro" valor={primera.fechaRegistro} />
                <Dato titulo="Cantidad Paciente" valor={primera.cantidadPaciente} />
                <span className={`ml-auto inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${completa ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                    {completa ? <><FontAwesomeIcon icon={faCheck} /> Completa</> : `${sinNorden} sin norden`}
                </span>
            </header>

            <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-sm">
                    <thead>
                        <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                            <th className="min-w-[14rem] px-4 py-2 text-left font-semibold">N° Orden asignado</th>
                            {COLUMNAS_FILA.map((columna) => (
                                <th key={columna.key} className={`px-3 py-2 font-semibold ${MONTOS.includes(columna.key) ? "text-right" : "text-left"}`}>
                                    {columna.titulo}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                        {filas.map((fila) => (
                            <tr key={fila.id} className="hover:bg-indigo-50/40">
                                <td className="px-4 py-2">{renderNorden(fila)}</td>
                                {COLUMNAS_FILA.map((columna) => (
                                    <td key={columna.key} className={`px-3 py-2 ${MONTOS.includes(columna.key) ? "text-right tabular-nums" : ""}`}>
                                        {fila[columna.key]}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
