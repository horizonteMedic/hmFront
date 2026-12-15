import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faCircleCheck, faFileInvoice, faMoneyBillWave, faPen, faTimes } from "@fortawesome/free-solid-svg-icons";
import { formatoFechaHora } from "../fechas";
import CheckDni, { mismoDni } from "../CheckDni";
import { etiquetaTipoPago } from "../pagos";

export const ESTADOS = {
    PENDIENTE: { label: "Pendiente", color: "bg-amber-100 text-amber-700" },
    APROBADO: { label: "Aprobado", color: "bg-emerald-100 text-emerald-700" },
    NO_APROBADO: { label: "No aprobado", color: "bg-red-100 text-red-700" },
};

// Anchos fijos para que las columnas queden alineadas entre tarjetas
const COLUMNAS = [
    ["N° Orden", "11%"], ["Orden", "9%"], ["Paciente", "14%"], ["Análisis", "14%"], ["Total", "5%"],
    ["Registro", "9%"], ["Aprobación", "9%"], ["Estado", "7%"], ["Pago", "15%"], ["Acción", "7%"],
];

const BOTON_ACCION = "flex h-8 w-8 items-center justify-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-40";

export default function TarjetaValidacion({ guia, ordenes, guardandoId, onValidar, onPago }) {
    const [primera] = ordenes;

    return (
        <section aria-label={`Guía ${guia}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center gap-3 border-b border-pink-100 bg-gradient-to-r from-pink-50 to-white px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-600 text-white">
                    <FontAwesomeIcon icon={faFileInvoice} />
                </span>
                <h3 className="m-0 text-base font-bold text-pink-950">Guía {guia || "sin número"}</h3>
                {primera.cliente && <span className="text-sm text-slate-500">{primera.cliente}</span>}
            </header>

            <div className="overflow-x-auto">
                <table className="w-full min-w-[1200px] table-fixed break-words text-sm">
                    <colgroup>
                        {COLUMNAS.map(([titulo, ancho]) => <col key={titulo} style={{ width: ancho }} />)}
                    </colgroup>
                    <thead>
                        <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                            {COLUMNAS.map(([titulo]) => <th key={titulo} className="px-3 py-2 text-left font-semibold">{titulo}</th>)}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                        {ordenes.map((orden) => {
                            const estado = ESTADOS[orden.estado] ?? ESTADOS.PENDIENTE;
                            const coincide = mismoDni(orden.nordenDni, orden.documentoLimpio);
                            const pendiente = orden.estado === "PENDIENTE"; // el backend solo valida órdenes pendientes
                            return (
                                <tr key={orden.id} className="hover:bg-pink-50/40">
                                    <td className="px-3 py-3">
                                        <strong>{orden.norden}</strong>
                                        {orden.nordenAuto && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase text-green-700">Auto</span>}
                                        <span className="mt-2 block text-xs text-slate-500">DNI {orden.nordenDni}{coincide && <CheckDni />}</span>
                                    </td>
                                    <td className="px-3 py-3">{orden.orden}</td>
                                    <td className="px-3 py-3">
                                        {orden.paciente}
                                        <span className="mt-2 block text-xs text-slate-500">{orden.documento || "Sin documento"}{coincide && <CheckDni />}</span>
                                    </td>
                                    <td className="px-3 py-3">
                                        {orden.analisis.map((item, i) => <span key={i} className="mt-2 block first:mt-0">{item.codigo} · {item.analisis}</span>)}
                                    </td>
                                    <td className="px-3 py-3 tabular-nums">{orden.total?.toFixed(2)}</td>
                                    <td className="px-3 py-3 text-xs">
                                        {formatoFechaHora(orden.fechaRegistro)}
                                        <span className="mt-2 block text-slate-500">{orden.usuarioRegistro}</span>
                                    </td>
                                    <td className="px-3 py-3 text-xs">
                                        {formatoFechaHora(orden.fechaAprobacion)}
                                        <span className="mt-2 block text-slate-500">{orden.usuarioAprobacion}</span>
                                    </td>
                                    <td className="px-3 py-3">
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${estado.color}`}>{estado.label}</span>
                                    </td>
                                    <td className="px-3 py-3">
                                        {orden.pago ? (
                                            <button
                                                type="button"
                                                onClick={() => onPago(orden)}
                                                title="Ver o editar los datos de pago"
                                                aria-label={`Editar pago de la orden ${orden.orden}`}
                                                className="flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-left text-xs text-emerald-800 hover:bg-emerald-100"
                                            >
                                                <FontAwesomeIcon icon={faCircleCheck} className="text-emerald-600" />
                                                <span className="min-w-0 flex-1">
                                                    <strong className="block">S/ {Number(orden.pago.monto).toFixed(2)}</strong>
                                                    <span className="block truncate">{etiquetaTipoPago(orden.pago.tipoPago)}</span>
                                                </span>
                                                <FontAwesomeIcon icon={faPen} className="text-emerald-500" />
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => onPago(orden)}
                                                aria-label={`Registrar pago de la orden ${orden.orden}`}
                                                className="flex items-center gap-2 rounded-xl border border-pink-200 px-3 py-1.5 text-xs font-semibold text-pink-700 hover:bg-pink-50"
                                            >
                                                <FontAwesomeIcon icon={faMoneyBillWave} /> Registrar pago
                                            </button>
                                        )}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                title="Aprobar"
                                                aria-label={`Aprobar orden ${orden.orden}`}
                                                disabled={guardandoId !== null || !pendiente}
                                                onClick={() => onValidar(orden, true)}
                                                className={`${BOTON_ACCION} ${orden.estado === "APROBADO" ? "border-emerald-600 bg-emerald-600 text-white disabled:opacity-100" : "border-emerald-300 text-emerald-600 hover:bg-emerald-50"}`}
                                            >
                                                <FontAwesomeIcon icon={faCheck} />
                                            </button>
                                            <button
                                                type="button"
                                                title="No aprobar"
                                                aria-label={`No aprobar orden ${orden.orden}`}
                                                disabled={guardandoId !== null || !pendiente}
                                                onClick={() => onValidar(orden, false)}
                                                className={`${BOTON_ACCION} ${orden.estado === "NO_APROBADO" ? "border-red-600 bg-red-600 text-white disabled:opacity-100" : "border-red-300 text-red-600 hover:bg-red-50"}`}
                                            >
                                                <FontAwesomeIcon icon={faTimes} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
