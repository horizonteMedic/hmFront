import { useState } from "react";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { hoyISO } from "../fechas";
import { BANCOS, TIPOS_PAGO, requiereBanco } from "../pagos";
import { Opciones } from "../ValidacionOrdenes/ModalPago";
import { cuotasPendientes, formatoFecha, formatoMonto } from "./facturas";

const BOTON = "rounded px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const ETIQUETA = "mb-1 block text-sm font-semibold";
const CAMPO = "w-full rounded border border-gray-300 px-3 py-2 text-sm";

// Registra el pago completo de una cuota. onGuardar(numeroCuota, pago) debe lanzar el error si falla.
export default function ModalCobro({ factura, onGuardar, onClose }) {
    const pendientes = cuotasPendientes(factura);
    const [numeroCuota, setNumeroCuota] = useState(pendientes[0].numero);
    const [form, setForm] = useState({ fechaPago: hoyISO(), tipoPago: "TRANSFERENCIA", banco: "", numeroOperacion: "" });
    const [error, setError] = useState("");
    const [guardando, setGuardando] = useState(false);

    const cuota = pendientes.find((pendiente) => pendiente.numero === numeroCuota);
    const conBanco = requiereBanco(form.tipoPago);
    const cambiar = (campo, valor) => { setForm((previo) => ({ ...previo, [campo]: valor })); setError(""); };

    const guardar = async (e) => {
        e.preventDefault();
        if (!form.fechaPago) return setError("Indique la fecha del pago.");
        if (form.fechaPago > hoyISO()) return setError("La fecha del pago no puede ser futura.");
        if (conBanco && !form.banco) return setError("Elija el banco.");
        if (conBanco && !form.numeroOperacion.trim()) return setError("Ingrese el N° de operación.");

        setGuardando(true);
        try {
            await onGuardar(numeroCuota, {
                fechaPago: form.fechaPago,
                monto: cuota.monto,
                tipoPago: form.tipoPago,
                banco: conBanco ? form.banco : null,
                numeroOperacion: conBanco ? form.numeroOperacion.trim() : null,
            });
        } catch (fallo) {
            setError(fallo.message);
            setGuardando(false);
        }
    };

    const cerrar = () => !guardando && onClose();

    return (
        <ModalBase
            title={`Registrar pago · ${factura.numero}`}
            onClose={cerrar}
            maxWidth="max-w-2xl"
            footer={
                <>
                    <button type="button" onClick={cerrar} disabled={guardando} className={`${BOTON} bg-gray-200 text-gray-700`}>Cancelar</button>
                    <button type="submit" form="form-cobro" disabled={guardando} className={`${BOTON} bg-primario text-white`}>{guardando ? "Guardando..." : "Guardar pago"}</button>
                </>
            }
        >
            <form id="form-cobro" onSubmit={guardar} noValidate className="flex flex-col gap-4">
                <div className="rounded-lg bg-slate-50 p-3">
                    <span className="block text-sm text-gray-600">{factura.razonSocial}</span>
                    <strong className="text-xl">{formatoMonto(cuota.monto, factura.moneda)}</strong>
                    <span className="ml-2 text-sm text-gray-600">vence {formatoFecha(cuota.fechaVencimiento)}</span>
                </div>
                {pendientes.length > 1 && (
                    <label className={ETIQUETA}>
                        Cuota
                        <select value={numeroCuota} onChange={(e) => setNumeroCuota(Number(e.target.value))} className={`${CAMPO} mt-1 font-normal`}>
                            {pendientes.map((p) => <option key={p.numero} value={p.numero}>{`Cuota ${p.numero} · ${formatoFecha(p.fechaVencimiento)} · ${formatoMonto(p.monto, factura.moneda)}`}</option>)}
                        </select>
                    </label>
                )}
                <label className={ETIQUETA}>
                    Fecha del pago
                    <input type="date" max={hoyISO()} value={form.fechaPago} onChange={(e) => cambiar("fechaPago", e.target.value)} className={`${CAMPO} mt-1 font-normal`} />
                </label>
                <div>
                    <span className={ETIQUETA}>Tipo de pago</span>
                    <Opciones nombre="Tipo de pago" opciones={TIPOS_PAGO} valor={form.tipoPago} onChange={(valor) => cambiar("tipoPago", valor)} />
                </div>
                {conBanco && (
                    <>
                        <div>
                            <span className={ETIQUETA}>Banco</span>
                            <Opciones nombre="Banco" opciones={BANCOS} valor={form.banco} onChange={(valor) => cambiar("banco", valor)} columnas="grid-cols-3" />
                        </div>
                        <label className={ETIQUETA}>
                            N° de operación
                            <input value={form.numeroOperacion} onChange={(e) => cambiar("numeroOperacion", e.target.value)} className={`${CAMPO} mt-1 font-normal`} />
                        </label>
                    </>
                )}
                {error && <p role="alert" className="mb-0 text-sm text-red-600">{error}</p>}
            </form>
        </ModalBase>
    );
}
