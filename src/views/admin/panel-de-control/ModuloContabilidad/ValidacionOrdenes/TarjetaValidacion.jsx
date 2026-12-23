import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faCircleCheck, faEye, faFileArrowUp, faFileInvoice, faFilePdf, faMoneyBillWave, faPen, faSpinner, faTimes } from "@fortawesome/free-solid-svg-icons";
import { formatoFechaHora } from "../fechas";
import CheckDni, { mismoDni } from "../CheckDni";
import { etiquetaTipoPago } from "../pagos";

export const ESTADOS = {
    PENDIENTE: { label: "Pendiente", color: "bg-amber-100 text-amber-700" },
    APROBADO: { label: "Aprobado", color: "bg-emerald-100 text-emerald-700" },
    NO_APROBADO: { label: "No aprobado", color: "bg-red-100 text-red-700" },
};

// Anchos fijos para que las columnas queden alineadas entre tarjetas.
// Con `true`, la columna solo se muestra a quien puede aprobar guías.
const COLUMNAS = [
    ["N° Orden", "11%"], ["Orden", "9%"], ["Paciente", "14%"], ["Análisis", "14%"], ["Total", "5%"],
    ["Registro", "9%"], ["Aprobación", "9%", true], ["Estado", "7%"], ["Pago", "15%", true], ["Acción", "7%", true],
];

const BOTON_ACCION = "flex h-8 w-8 items-center justify-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-40";

const BOTON_PDF = "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold";

// motivoSinSubida: por qué no se puede subir el PDF ("" si se puede)
export default function TarjetaValidacion({
    guia, estadoGuia, ordenes, tienePdf, motivoSinSubida, subiendoPdf, puedeAprobar, validando, onValidar, onPago, onVerPdf, onSubirPdf,
}) {
    const [primera] = ordenes;
    const estadoDeLaGuia = ESTADOS[estadoGuia];
    const columnas = COLUMNAS.filter(([, , soloAprobador]) => puedeAprobar || !soloAprobador);

    const subidaBloqueada = subiendoPdf || validando || Boolean(motivoSinSubida);

    const elegirPdf = (e) => {
        const [archivo] = e.target.files;
        e.target.value = ""; // permite volver a elegir el mismo archivo
        if (archivo) onSubirPdf(archivo);
    };

    return (
        <section aria-label={`Guía ${guia}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center gap-3 border-b border-bebe-200 bg-bebe-100 px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bebe-300 text-bebe-900">
                    <FontAwesomeIcon icon={faFileInvoice} />
                </span>
                <h3 className="m-0 text-base font-bold text-bebe-900">Guía {guia || "sin número"}</h3>
                {primera.cliente && <span className="text-sm text-slate-500">{primera.cliente}</span>}
                <div className="ml-auto flex items-center gap-3">
                    {tienePdf ? (
                        <button type="button" onClick={onVerPdf} aria-label={`Ver PDF de la guía ${guia}`} className={`${BOTON_PDF} border-bebe-300 bg-white text-bebe-800 hover:bg-bebe-50`}>
                            <FontAwesomeIcon icon={faFilePdf} /> Ver PDF
                        </button>
                    ) : (
                        <span className="text-xs font-semibold text-slate-500">Sin PDF</span>
                    )}
                    <label
                        title={motivoSinSubida || undefined}
                        className={`${BOTON_PDF} mb-0 border-bebe-300 bg-white text-bebe-800 focus-within:ring-2 focus-within:ring-bebe-400 ${subidaBloqueada ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-bebe-50"}`}
                    >
                        <FontAwesomeIcon icon={subiendoPdf ? faSpinner : faFileArrowUp} spin={subiendoPdf} />
                        {subiendoPdf ? "Subiendo..." : tienePdf ? "Reemplazar PDF" : "Subir PDF"}
                        <input
                            type="file"
                            accept=".pdf,application/pdf"
                            disabled={subidaBloqueada}
                            onChange={elegirPdf}
                            aria-label={`${tienePdf ? "Reemplazar" : "Subir"} PDF de la guía ${guia || "sin número"}`}
                            className="sr-only"
                        />
                    </label>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${estadoDeLaGuia.color}`}>{estadoDeLaGuia.label}</span>
                </div>
            </header>

            <div className="overflow-x-auto">
                <table className={`w-full ${puedeAprobar ? "min-w-[1200px]" : "min-w-[850px]"} table-fixed break-words text-sm`}>
                    <colgroup>
                        {columnas.map(([titulo, ancho]) => <col key={titulo} style={{ width: ancho }} />)}
                    </colgroup>
                    <thead>
                        <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                            {columnas.map(([titulo]) => <th key={titulo} className="px-3 py-2 text-left font-semibold">{titulo}</th>)}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                        {ordenes.map((orden) => {
                            const estado = ESTADOS[orden.estado] ?? ESTADOS.PENDIENTE;
                            const coincide = mismoDni(orden.nordenDni, orden.documentoLimpio);
                            const pendiente = orden.estado === "PENDIENTE"; // el backend solo valida órdenes pendientes
                            const aprobada = orden.estado === "APROBADO"; // su pago ya no se puede reemplazar
                            return (
                                <tr key={orden.id} className="hover:bg-bebe-50">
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
                                    {puedeAprobar && (
                                        <td className="px-3 py-3 text-xs">
                                            {formatoFechaHora(orden.fechaAprobacion)}
                                            <span className="mt-2 block text-slate-500">{orden.usuarioAprobacion}</span>
                                        </td>
                                    )}
                                    <td className="px-3 py-3">
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${estado.color}`}>{estado.label}</span>
                                    </td>
                                    {puedeAprobar && (
                                        <>
                                            <td className="px-3 py-3">
                                                {orden.pago ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onPago(orden)}
                                                        title={aprobada ? "Ver los datos de pago" : "Ver o editar los datos de pago"}
                                                        aria-label={`${aprobada ? "Ver" : "Editar"} pago de la orden ${orden.orden}`}
                                                        className="flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-left text-xs text-emerald-800 hover:bg-emerald-100"
                                                    >
                                                        <FontAwesomeIcon icon={faCircleCheck} className="text-emerald-600" />
                                                        <span className="min-w-0 flex-1">
                                                            <strong className="block">S/ {Number(orden.pago.monto).toFixed(2)}</strong>
                                                            <span className="block truncate">{etiquetaTipoPago(orden.pago.tipoPago)}</span>
                                                        </span>
                                                        <FontAwesomeIcon icon={aprobada ? faEye : faPen} className="text-emerald-500" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => onPago(orden)}
                                                        aria-label={`Registrar pago de la orden ${orden.orden}`}
                                                        className="flex items-center gap-2 rounded-xl border border-bebe-300 px-3 py-1.5 text-xs font-semibold text-bebe-800 hover:bg-bebe-50"
                                                    >
                                                        <FontAwesomeIcon icon={faMoneyBillWave} /> Registrar pago
                                                    </button>
                                                )}
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        title="Aprobar la guía"
                                                        aria-label={`Aprobar orden ${orden.orden}`}
                                                        disabled={validando || !pendiente}
                                                        onClick={() => onValidar(orden, true)}
                                                        className={`${BOTON_ACCION} ${orden.estado === "APROBADO" ? "border-emerald-600 bg-emerald-600 text-white disabled:opacity-100" : "border-emerald-300 text-emerald-600 hover:bg-emerald-50"}`}
                                                    >
                                                        <FontAwesomeIcon icon={faCheck} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        title="No aprobar la guía"
                                                        aria-label={`No aprobar orden ${orden.orden}`}
                                                        disabled={validando || !pendiente}
                                                        onClick={() => onValidar(orden, false)}
                                                        className={`${BOTON_ACCION} ${orden.estado === "NO_APROBADO" ? "border-red-600 bg-red-600 text-white disabled:opacity-100" : "border-red-300 text-red-600 hover:bg-red-50"}`}
                                                    >
                                                        <FontAwesomeIcon icon={faTimes} />
                                                    </button>
                                                </div>
                                            </td>
                                        </>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
