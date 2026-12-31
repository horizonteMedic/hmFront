import { useState } from "react";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp, faTrash } from "@fortawesome/free-solid-svg-icons";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { esPdf } from "../guias";
import { registrarFactura } from "./controllerFacturas";
import { avisosDe, cuerpoFactura, formatoFecha, formatoMonto, formularioDe, motivoRechazo, validarFactura } from "./facturas";
import Desplegable from "./Desplegable";
import FormFactura from "./FormFactura";
import { leerFacturaPdf } from "./leerFacturaPdf";
import VisorPdf from "./VisorPdf";

const BOTON = "rounded px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

const leer = async (archivo, clientes) => {
    if (!esPdf(archivo)) return { rechazo: "No es un PDF." };
    try {
        const leida = await leerFacturaPdf(archivo);
        return { leida, rechazo: motivoRechazo(leida), form: formularioDe(leida, clientes) };
    } catch (error) {
        console.error("No se pudo leer la factura:", error);
        return { rechazo: "No se pudo abrir el PDF: puede estar dañado o protegido." };
    }
};

// clientes: empresas y contratas registradas; onGuardadas(): se llama cuando se guardó al menos una
export default function ModalSubirFacturas({ clientes, token, usuario, onGuardadas, onClose }) {
    // { id, archivo, leyendo, leida, form, rechazo, guardada, error }
    const [items, setItems] = useState([]);
    const [activaId, setActivaId] = useState(null); // la que se revisa junto a su PDF
    const [guardando, setGuardando] = useState(false);
    const [arrastrando, setArrastrando] = useState(false);

    const actualizar = (id, cambios) => setItems((previos) => previos.map((item) => (item.id === id ? { ...item, ...cambios } : item)));

    const agregar = async (archivos) => {
        const nuevos = [...archivos].map((archivo) => ({ id: crypto.randomUUID(), archivo, leyendo: true }));
        setItems((previos) => [...previos, ...nuevos]);
        for (const { id, archivo } of nuevos) {
            actualizar(id, { ...(await leer(archivo, clientes)), leyendo: false });
        }
    };

    const revisados = items.map((item) => {
        if (!item.form || item.rechazo) return { ...item, errores: {}, avisos: [], lista: false };
        const repetida = item.form.numero && items.some((otro) => otro.id !== item.id && !otro.rechazo && otro.form?.numero === item.form.numero);
        const errores = validarFactura(item.form);
        if (repetida) errores.numero = "Esta factura está más de una vez en la lista.";
        return { ...item, errores, avisos: avisosDe(item.form, item.leida, clientes), lista: !Object.keys(errores).length };
    });
    const porGuardar = revisados.filter((item) => item.lista && !item.guardada);
    const leyendo = items.some((item) => item.leyendo);
    const revisables = revisados.filter((item) => item.form && !item.rechazo && !item.guardada);
    const activa = revisables.find((item) => item.id === activaId) ?? revisables[0];

    const guardar = async () => {
        setGuardando(true);
        let guardadas = 0;
        // Una factura que falla no detiene a las demás
        for (const { id, form, archivo } of porGuardar) {
            actualizar(id, { error: "" });
            try {
                await registrarFactura(cuerpoFactura(form, usuario), archivo, token);
                actualizar(id, { guardada: true });
                guardadas++;
            } catch (error) {
                actualizar(id, { error: error.message });
            }
        }
        setGuardando(false);
        if (guardadas) onGuardadas();
        if (guardadas === items.length) {
            onClose();
            Swal.fire({ toast: true, position: "top-end", icon: "success", title: guardadas === 1 ? "Factura guardada" : `${guardadas} facturas guardadas`, showConfirmButton: false, timer: 2500 });
        }
    };

    const cerrar = async () => {
        if (guardando) return;
        if (items.some((item) => item.form && !item.rechazo && !item.guardada)) {
            const { isConfirmed } = await Swal.fire({
                title: "¿Cerrar sin guardar?",
                text: "Las facturas que no guardó se perderán.",
                icon: "warning",
                showCancelButton: true,
                focusCancel: true,
                confirmButtonText: "Cerrar sin guardar",
                cancelButtonText: "Seguir revisando",
            });
            if (!isConfirmed) return;
        }
        onClose();
    };

    const etiquetaDe = (item) => {
        if (item.leyendo) return ["Leyendo...", "bg-slate-100 text-slate-600"];
        if (item.guardada) return ["Guardada", "bg-emerald-100 text-emerald-800"];
        if (item.rechazo) return ["No se puede registrar", "bg-red-100 text-red-700"];
        if (!item.lista) return ["Falta completar", "bg-amber-100 text-amber-800"];
        return item.avisos.length ? ["Lista, con avisos", "bg-amber-100 text-amber-800"] : ["Lista", "bg-emerald-100 text-emerald-800"];
    };

    return (
        <ModalBase
            title="Subir facturas"
            onClose={cerrar}
            maxWidth="max-w-[1500px]"
            footer={
                <>
                    <button type="button" onClick={cerrar} disabled={guardando} className={`${BOTON} bg-gray-200 text-gray-700`}>Cerrar</button>
                    <button type="button" onClick={guardar} disabled={guardando || leyendo || !porGuardar.length} className={`${BOTON} bg-primario text-white`}>
                        {guardando ? "Guardando..." : `Guardar (${porGuardar.length})`}
                    </button>
                </>
            }
        >
            <div className="flex flex-col gap-5 lg:flex-row">
                <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-3 p-0">
                    {!items.length && <li className="py-8 text-center text-gray-500">Cargue una o varias facturas: sus datos aparecerán aquí para revisarlos.</li>}
                    {revisados.map((item) => {
                        const [texto, color] = etiquetaDe(item);
                        const mensaje = item.rechazo || item.error;
                        const esActiva = item.id === activa?.id;
                        const revisable = revisables.includes(item);
                        const titulo = item.form?.razonSocial || item.leida?.razonSocial || item.archivo.name;
                        return (
                            <li key={item.id} className={`animate-aparecer rounded-lg border p-3 transition-colors duration-300 ${esActiva ? "border-bebe-400" : "border-gray-200"}`}>
                                <div className="flex items-center gap-3">
                                    {revisable && !esActiva ? (
                                        <button type="button" onClick={() => setActivaId(item.id)} className="flex min-w-0 flex-1 animate-aparecer flex-wrap items-center justify-between gap-x-4 text-left hover:text-bebe-700">
                                            <span className="min-w-0">
                                                <strong className="block truncate">{titulo}</strong>
                                                <span className="text-sm text-gray-500">{item.form.numero || item.archivo.name}</span>
                                            </span>
                                            <span className="text-sm">
                                                <strong>{formatoMonto(item.form.neto, item.form.moneda)}</strong> · Vence {formatoFecha(item.form.cuotas[0].fechaVencimiento)}
                                            </span>
                                        </button>
                                    ) : (
                                        <span className="min-w-0 flex-1 animate-aparecer truncate text-sm text-gray-500">{item.guardada ? `${titulo} · ${item.form.numero}` : item.archivo.name}</span>
                                    )}
                                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{texto}</span>
                                    {!item.guardada && (
                                        <button type="button" disabled={guardando} onClick={() => setItems((previos) => previos.filter((otro) => otro.id !== item.id))} aria-label={`Quitar ${item.archivo.name}`} title="Quitar de la lista" className="px-1 text-gray-400 hover:text-red-600 disabled:opacity-40">
                                            <FontAwesomeIcon icon={faTrash} />
                                        </button>
                                    )}
                                </div>
                                {mensaje && <p role="alert" className="mb-0 mt-2 text-sm text-red-600">{mensaje}</p>}
                                {revisable && (
                                    <Desplegable abierto={esActiva}>
                                        <div className="mt-3 flex flex-col gap-3">
                                            {item.avisos.map((aviso) => <p key={aviso} className="mb-0 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">{aviso}</p>)}
                                            <FormFactura form={item.form} errores={item.errores} clientes={clientes} rucLeido={item.leida.rucCliente} disabled={guardando} onChange={(form) => actualizar(item.id, { form, error: "" })} />
                                        </div>
                                    </Desplegable>
                                )}
                            </li>
                        );
                    })}
                </ul>

                <aside aria-label="PDF de la factura" className="flex h-[72vh] flex-col gap-2 self-start max-lg:w-full lg:sticky lg:top-0 lg:w-[48%]">
                    <label
                        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
                        onDragLeave={() => setArrastrando(false)}
                        onDrop={(e) => { e.preventDefault(); setArrastrando(false); if (!guardando) agregar(e.dataTransfer.files); }}
                        className={`flex items-center justify-center gap-3 rounded-lg border-2 border-dashed text-center text-bebe-800 focus-within:ring-2 focus-within:ring-bebe-400 ${activa ? "px-3 py-2" : "flex-1 flex-col p-6"} ${arrastrando ? "border-bebe-600 bg-bebe-100" : "border-bebe-300 hover:bg-bebe-50"} ${guardando ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                    >
                        <FontAwesomeIcon icon={faFileArrowUp} className={activa ? "" : "text-3xl"} />
                        <strong>{activa ? "Agregar más facturas" : "Arrastre aquí las facturas en PDF o haga clic para elegirlas"}</strong>
                        <input
                            type="file"
                            accept=".pdf,application/pdf"
                            multiple
                            disabled={guardando}
                            onChange={(e) => { agregar(e.target.files); e.target.value = ""; }}
                            className="sr-only"
                        />
                    </label>
                    {activa && <VisorPdf pdf={activa.archivo} titulo={activa.form.numero || activa.archivo.name} />}
                </aside>
            </div>
        </ModalBase>
    );
}
