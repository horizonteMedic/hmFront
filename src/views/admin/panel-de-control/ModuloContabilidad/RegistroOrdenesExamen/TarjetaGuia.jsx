import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faFileInvoice } from "@fortawesome/free-solid-svg-icons";
import { COLUMNAS } from "./leerExcel";
import CheckDni from "../CheckDni";

// Datos comunes a toda la guía: van en la cabecera de la tarjeta y no se repiten por fila
const EN_CABECERA = ["cliente", "guia", "fechaRegistro", "cantidadPaciente"];
const COLUMNAS_FILA = COLUMNAS.filter((columna) => !EN_CABECERA.includes(columna.key));
const MONTOS = ["subTotal", "igv", "total", "monto"];

// Anchos fijos (suman 100 con la columna del norden) para que las columnas queden alineadas entre tarjetas
const ANCHO_NORDEN = "15%";
const ANCHOS = {
    orden: "9%", paciente: "13%", documento: "10%", edad: "4%", sexo: "4%",
    subTotal: "7%", igv: "5%", total: "6%", codigo: "6%", analisis: "15%", monto: "6%",
};

const Dato = ({ titulo, valor }) => (
    <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">{titulo}</p>
        <p className="text-sm font-medium text-slate-700">{valor || "—"}</p>
    </div>
);

export default function TarjetaGuia({ guia, filas, sinNorden, renderNorden, coincideDni }) {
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
                <table className="w-full min-w-[1200px] table-fixed break-words text-sm">
                    <colgroup>
                        <col style={{ width: ANCHO_NORDEN }} />
                        {COLUMNAS_FILA.map((columna) => <col key={columna.key} style={{ width: ANCHOS[columna.key] }} />)}
                    </colgroup>
                    <thead>
                        <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                            <th className="px-4 py-2 text-left font-semibold">N° Orden asignado</th>
                            {COLUMNAS_FILA.map((columna) => (
                                <th key={columna.key} className={`px-2 py-2 font-semibold ${MONTOS.includes(columna.key) ? "text-right" : "text-left"}`}>
                                    {columna.titulo}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                        {filas.map((fila) => (
                            <tr key={fila.id} className="hover:bg-indigo-50/40">
                                <td className="px-4 py-3">{renderNorden(fila)}</td>
                                {COLUMNAS_FILA.map((columna) => (
                                    <td key={columna.key} className={`px-2 py-3 ${MONTOS.includes(columna.key) ? "text-right tabular-nums" : ""}`}>
                                        {fila[columna.key]}
                                        {columna.key === "documento" && coincideDni(fila) && <CheckDni />}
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
