import { useId } from "react";
import InputAutocomplete from "../../../../components/reusableComponents/InputAutocomplete";
import { hoyISO } from "../fechas";
import { COLORES_SITUACION, MONEDAS, TIPOS_CLIENTE, conCliente, conNeto, conTipoCliente, situacionDe, sumarDias } from "./facturas";

const PLAZOS = [15, 30, 60];
const MONTO = { type: "number", inputMode: "decimal", min: "0", step: "0.01" };
const borde = (error) => (error ? "border-red-400" : "border-gray-300");

function Campo({ etiqueta, error, children }) {
    const id = useId();
    const props = {
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `${id}-error` : undefined,
        className: `w-full rounded border bg-white px-2 py-1 text-sm text-slate-800 ${borde(error)}`,
    };
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-xs text-gray-500">{etiqueta}</label>
            {children(props)}
            {error && <p id={`${id}-error`} className="mb-0 mt-1 text-xs text-red-600">{error}</p>}
        </div>
    );
}

// Empresa o contrata: se elige de las registradas, buscando por RUC o razón social
function Cliente({ form, error, clientes, rucLeido, disabled, onChange }) {
    const id = useId();
    const tipo = TIPOS_CLIENTE.find((t) => t.value === form.tipoCliente);
    return (
        <div>
            <div role="radiogroup" aria-label="Tipo de cliente" className="mb-2 inline-flex overflow-hidden rounded border border-bebe-300">
                {TIPOS_CLIENTE.map(({ value, label }) => (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={value === form.tipoCliente}
                        onClick={() => onChange(conTipoCliente(form, value, rucLeido, clientes))}
                        className={`px-4 py-1 text-sm font-semibold ${value === form.tipoCliente ? "bg-bebe-300 text-bebe-900" : "bg-white text-slate-600 hover:bg-bebe-50"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <InputAutocomplete
                key={form.tipoCliente}
                name={`${id}-cliente`}
                label={tipo.label}
                labelOnTop
                required
                soloSeleccion
                value={form.razonSocial}
                onSelect={(cliente) => onChange(conCliente(form, cliente))}
                options={clientes.filter((cliente) => cliente.tipo === form.tipoCliente)}
                getLabel={(cliente) => cliente.razonSocial}
                getKey={(cliente) => `${cliente.ruc}-${cliente.razonSocial}`}
                getDetalle={(cliente) => cliente.ruc}
                detallePrefijo="RUC"
                placeholder="Buscar por RUC o razón social..."
                disabled={disabled}
                error={error}
                className="text-base text-slate-800"
            />
            {form.rucCliente && <p className="mb-0 mt-1 text-sm text-gray-600">RUC {form.rucCliente}</p>}
        </div>
    );
}

// Datos de una factura leída, siempre editables. onChange recibe el formulario completo.
export default function FormFactura({ form, errores, clientes, rucLeido, disabled, onChange }) {
    const id = useId();
    const cambiar = (campo) => (e) => onChange({ ...form, [campo]: e.target.value });
    const cambiarCuota = (indice, cambios) =>
        onChange({ ...form, cuotas: form.cuotas.map((cuota, i) => (i === indice ? { ...cuota, ...cambios } : cuota)) });

    const agregarCuota = () =>
        onChange({ ...form, cuotas: [...form.cuotas, { numero: form.cuotas.length + 1, fechaVencimiento: "", monto: "" }] });

    const quitarCuota = (indice) => {
        const cuotas = form.cuotas.filter((_, i) => i !== indice).map((cuota, i) => ({ ...cuota, numero: i + 1 }));
        onChange(conNeto({ ...form, cuotas }, form.neto));
    };

    const unaCuota = form.cuotas.length === 1;
    const conFecha = form.cuotas.filter((cuota) => cuota.fechaVencimiento);
    const situacion = conFecha.length ? situacionDe({ cuotas: conFecha }, hoyISO()) : null;
    const simbolo = MONEDAS.find((moneda) => moneda.value === form.moneda)?.simbolo ?? "";

    return (
        <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
            <Cliente form={form} error={errores.cliente} clientes={clientes} rucLeido={rucLeido} disabled={disabled} onChange={onChange} />

            <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-bebe-100 px-4 py-3 text-bebe-900">
                    <label htmlFor={`${id}-neto`} className="block text-sm">Por cobrar (neto)</label>
                    <div className="flex items-center gap-2 text-2xl font-bold">
                        <span>{simbolo}</span>
                        <input {...MONTO} id={`${id}-neto`} value={form.neto} onChange={(e) => onChange(conNeto(form, e.target.value))} aria-invalid={Boolean(errores.neto)} className={`w-full min-w-0 rounded border bg-white px-2 py-1 font-bold ${borde(errores.neto)}`} />
                    </div>
                    {errores.neto && <p className="mb-0 mt-1 text-xs text-red-700">{errores.neto}</p>}
                </div>

                <div className={`rounded-lg px-4 py-3 ${COLORES_SITUACION[situacion?.clave ?? "PROXIMA"]}`}>
                    <span className="block text-sm">{unaCuota ? "Vencimiento" : `${form.cuotas.length} cuotas`}{situacion && ` · ${situacion.texto}`}</span>
                    <div className="flex flex-col gap-2">
                        {form.cuotas.map((cuota, i) => (
                            <div key={cuota.numero} className="flex flex-wrap items-center gap-2">
                                <input
                                    type="date"
                                    aria-label={`Vencimiento de la cuota ${cuota.numero}`}
                                    min={form.fechaEmision || undefined}
                                    value={cuota.fechaVencimiento}
                                    onChange={(e) => cambiarCuota(i, { fechaVencimiento: e.target.value })}
                                    className={`min-w-0 rounded border bg-white px-2 py-1 text-slate-800 ${unaCuota ? "w-full text-2xl font-bold" : "text-sm"} ${borde(errores.cuotas)}`}
                                />
                                {!unaCuota && (
                                    <>
                                        <input {...MONTO} aria-label={`Monto de la cuota ${cuota.numero}`} placeholder="Monto" value={cuota.monto} onChange={(e) => cambiarCuota(i, { monto: e.target.value })} className={`w-32 rounded border bg-white px-2 py-1 text-sm text-slate-800 ${borde(errores.cuotas)}`} />
                                        <button type="button" onClick={() => quitarCuota(i)} aria-label={`Quitar la cuota ${cuota.numero}`} className="text-sm text-red-700 underline">Quitar</button>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                    {errores.cuotas && <p className="mb-0 mt-1 text-xs text-red-700">{errores.cuotas}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
                        {unaCuota && form.fechaEmision && PLAZOS.map((dias) => (
                            <button key={dias} type="button" onClick={() => cambiarCuota(0, { fechaVencimiento: sumarDias(form.fechaEmision, dias) })} className="rounded border border-gray-300 bg-white px-2 py-0.5 hover:bg-slate-50">
                                {dias} días
                            </button>
                        ))}
                        <button type="button" onClick={agregarCuota} className="underline">Agregar cuota</button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Campo etiqueta="N° de factura" error={errores.numero}>
                    {(p) => <input {...p} value={form.numero} onChange={(e) => onChange({ ...form, numero: e.target.value.trim().toUpperCase() })} />}
                </Campo>
                <Campo etiqueta="Emisión" error={errores.fechaEmision}>
                    {(p) => <input {...p} type="date" value={form.fechaEmision} onChange={cambiar("fechaEmision")} />}
                </Campo>
                <Campo etiqueta="Moneda" error={errores.moneda}>
                    {(p) => (
                        <select {...p} value={form.moneda} onChange={cambiar("moneda")}>
                            <option value="">Elegir...</option>
                            {MONEDAS.map((moneda) => <option key={moneda.value} value={moneda.value}>{moneda.label}</option>)}
                        </select>
                    )}
                </Campo>
                <Campo etiqueta="Total" error={errores.total}>
                    {(p) => <input {...p} {...MONTO} value={form.total} onChange={cambiar("total")} />}
                </Campo>
                <Campo etiqueta="Subtotal">
                    {(p) => <input {...p} {...MONTO} value={form.subTotal} onChange={cambiar("subTotal")} />}
                </Campo>
                <Campo etiqueta="IGV">
                    {(p) => <input {...p} {...MONTO} value={form.igv} onChange={cambiar("igv")} />}
                </Campo>
                <Campo etiqueta={`Detracción${form.porcentajeDetraccion ? ` (${form.porcentajeDetraccion}%)` : ""}`}>
                    {(p) => <input {...p} {...MONTO} value={form.montoDetraccion} onChange={cambiar("montoDetraccion")} />}
                </Campo>
            </div>
        </fieldset>
    );
}
