import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMoneyBillWave, faTimes } from "@fortawesome/free-solid-svg-icons";
import { hoyISO } from "../fechas";
import { BANCOS, COMPROBANTES, TIPOS_PAGO, requiereBanco } from "../pagos";

const ETIQUETA = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500";
const CAMPO = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-bebe-500 focus:ring-2 focus:ring-bebe-200";

// Grupo de opciones tipo "chip" (una sola elegible)
export function Opciones({ nombre, opciones, valor, onChange, columnas = "grid-cols-2 sm:grid-cols-4" }) {
    return (
        <div role="radiogroup" aria-label={nombre} className={`grid gap-2 ${columnas}`}>
            {opciones.map((opcion) => {
                const activa = opcion.value === valor;
                return (
                    <button
                        key={opcion.value}
                        type="button"
                        role="radio"
                        aria-checked={activa}
                        onClick={() => onChange(opcion.value)}
                        className={`whitespace-nowrap rounded-xl border px-3 py-2 text-center text-sm font-medium transition ${activa ? "border-bebe-400 bg-bebe-300 text-bebe-900" : "border-slate-200 bg-white text-slate-600 hover:border-bebe-300 hover:bg-bebe-50"}`}
                    >
                        {opcion.label}
                    </button>
                );
            })}
        </div>
    );
}

const formularioInicial = (orden) => {
    const pago = orden.pago;
    return {
        fechaPago: pago?.fechaPago?.slice(0, 10) ?? hoyISO(),
        monto: String(pago?.monto ?? orden.total ?? ""),
        tipoPago: pago?.tipoPago ?? "",
        banco: pago?.banco ?? "",
        numeroOperacion: pago?.numeroOperacion ?? "",
        tipoComprobante: pago?.tipoComprobante ?? "FACTURA",
        numeroComprobante: pago?.numeroComprobante ?? "",
    };
};

const validar = (f) => {
    const errores = {};
    if (!f.fechaPago) errores.fechaPago = "Indique la fecha del pago.";
    if (!(Number(f.monto) > 0)) errores.monto = "Ingrese un monto mayor a 0.";
    if (!f.tipoPago) errores.tipoPago = "Elija el tipo de pago.";
    if (requiereBanco(f.tipoPago)) {
        if (!f.banco) errores.banco = "Elija el banco.";
        if (!f.numeroOperacion.trim()) errores.numeroOperacion = "Ingrese el N° de operación.";
    }
    if (!f.numeroComprobante.trim()) errores.numeroComprobante = "Ingrese el número del comprobante.";
    return errores;
};

const MensajeError = ({ texto }) => (texto ? <p role="alert" className="mb-0 mt-1 text-xs text-red-600">{texto}</p> : null);

export default function ModalPago({ orden, onGuardar, onClose }) {
    const [form, setForm] = useState(() => formularioInicial(orden));
    const [errores, setErrores] = useState({});
    const [guardando, setGuardando] = useState(false);
    const [errorGuardado, setErrorGuardado] = useState("");

    useEffect(() => {
        const cerrarConEsc = (e) => e.key === "Escape" && !guardando && onClose();
        document.addEventListener("keydown", cerrarConEsc);
        return () => document.removeEventListener("keydown", cerrarConEsc);
    }, [guardando, onClose]);

    const cambiar = (campo) => (valor) => {
        setForm((previo) => ({ ...previo, [campo]: valor }));
        setErrores((previos) => ({ ...previos, [campo]: undefined }));
    };
    const deInput = (campo) => (e) => cambiar(campo)(e.target.value);

    const comprobante = COMPROBANTES.find((c) => c.value === form.tipoComprobante);
    const conBanco = requiereBanco(form.tipoPago);
    const soloLectura = Boolean(orden.pago) && orden.estado === "APROBADO"; // el backend no deja reemplazarlo
    const titulo = orden.pago ? "Editar datos de pago" : "Registrar datos de pago";

    const guardar = async (e) => {
        e.preventDefault();
        const encontrados = validar(form);
        setErrores(encontrados);
        if (Object.keys(encontrados).length) return;

        setGuardando(true);
        setErrorGuardado("");
        try {
            await onGuardar({
                fechaPago: form.fechaPago,
                monto: Number(form.monto),
                tipoPago: form.tipoPago,
                banco: conBanco ? form.banco : null,
                numeroOperacion: conBanco ? form.numeroOperacion.trim() : null,
                tipoComprobante: form.tipoComprobante,
                numeroComprobante: form.numeroComprobante.trim(),
            });
        } catch (error) {
            setErrorGuardado(error.message || "No se pudo registrar el pago.");
            setGuardando(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form
                onSubmit={guardar}
                noValidate
                role="dialog"
                aria-modal="true"
                aria-label="Datos de pago"
                className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
                <header className="flex items-start gap-3 bg-bebe-300 px-5 py-4 text-bebe-900">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/40 text-lg">
                        <FontAwesomeIcon icon={faMoneyBillWave} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="m-0 text-lg font-bold">{soloLectura ? "Datos de pago" : titulo}</h2>
                        <p className="mb-0 truncate text-sm text-bebe-800">
                            Orden {orden.orden} · {orden.paciente} · Total S/ {orden.total?.toFixed(2)}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} disabled={guardando} aria-label="Cerrar" className="rounded-lg px-2 py-1 hover:bg-white/40">
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                </header>

                <div className="flex flex-col gap-5 overflow-y-auto p-5">
                    {soloLectura && <p className="mb-0 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">La orden está aprobada: el pago ya no se puede modificar.</p>}
                    <fieldset disabled={soloLectura} className="contents">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className={ETIQUETA} htmlFor="pago-fecha">Fecha del pago</label>
                            <input id="pago-fecha" type="date" value={form.fechaPago} onChange={deInput("fechaPago")} className={CAMPO} />
                            <MensajeError texto={errores.fechaPago} />
                        </div>
                        <div>
                            <label className={ETIQUETA} htmlFor="pago-monto">Monto (S/)</label>
                            <input id="pago-monto" type="number" inputMode="decimal" min="0" step="0.01" value={form.monto} onChange={deInput("monto")} className={CAMPO} />
                            <MensajeError texto={errores.monto} />
                        </div>
                    </div>

                    <div>
                        <span className={ETIQUETA}>Tipo de pago</span>
                        <Opciones nombre="Tipo de pago" opciones={TIPOS_PAGO} valor={form.tipoPago} onChange={cambiar("tipoPago")} />
                        <MensajeError texto={errores.tipoPago} />
                    </div>

                    {conBanco && (
                        <div className="grid gap-4 sm:grid-cols-[3fr_2fr]">
                            <div>
                                <span className={ETIQUETA}>Banco</span>
                                <Opciones nombre="Banco" opciones={BANCOS} valor={form.banco} onChange={cambiar("banco")} columnas="grid-cols-3" />
                                <MensajeError texto={errores.banco} />
                            </div>
                            <div>
                                <label className={ETIQUETA} htmlFor="pago-operacion">N° de operación</label>
                                <input id="pago-operacion" value={form.numeroOperacion} onChange={deInput("numeroOperacion")} className={CAMPO} />
                                <MensajeError texto={errores.numeroOperacion} />
                            </div>
                        </div>
                    )}

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <span className={ETIQUETA}>Comprobante</span>
                        <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
                            <Opciones nombre="Tipo de comprobante" opciones={COMPROBANTES} valor={form.tipoComprobante} onChange={cambiar("tipoComprobante")} columnas="grid-cols-2" />
                            <div>
                                <input
                                    aria-label={comprobante.numero}
                                    placeholder={`${comprobante.numero} · ${comprobante.ejemplo}`}
                                    value={form.numeroComprobante}
                                    onChange={deInput("numeroComprobante")}
                                    className={CAMPO}
                                />
                                <MensajeError texto={errores.numeroComprobante} />
                            </div>
                        </div>
                    </div>

                    </fieldset>

                    {errorGuardado && <p role="alert" className="mb-0 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errorGuardado}</p>}
                </div>

                <footer className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
                    <button type="button" onClick={onClose} disabled={guardando} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 disabled:opacity-50">
                        {soloLectura ? "Cerrar" : "Cancelar"}
                    </button>
                    {!soloLectura && (
                        <button type="submit" disabled={guardando} className="rounded-xl bg-bebe-300 px-5 py-2 text-sm font-semibold text-bebe-900 hover:bg-bebe-400 disabled:opacity-50">
                            {guardando ? "Guardando..." : "Guardar pago"}
                        </button>
                    )}
                </footer>
            </form>
        </div>
    );
}
