import { useState } from "react";
import Swal from "sweetalert2";
import { useAuthStore } from "../../../../../store/auth";
import { LABORATORIOS, listarOrdenes, registrarPago, validarOrden } from "../controllerContabilidad";
import { hoyISO } from "../fechas";
import TarjetaValidacion, { ESTADOS } from "./TarjetaValidacion";
import ModalPago from "./ModalPago";

const CAMPO = "mt-1 rounded border border-gray-300 px-3 py-2 font-normal";

export default function ValidacionOrdenes() {
    const token = useAuthStore((state) => state.token);
    const usuario = useAuthStore((state) => state.userlogued?.sub ?? "");

    // Criterios de búsqueda (se envían al backend al pulsar Buscar)
    const [criterios, setCriterios] = useState(() => ({ laboratorio: LABORATORIOS[0].value, fechaInicio: hoyISO(), fechaFin: hoyISO() }));
    // Filtros sobre el resultado
    const [estado, setEstado] = useState("");
    const [textoOrden, setTextoOrden] = useState("");

    const [ordenes, setOrdenes] = useState(null); // null: aún no se buscó
    const [buscando, setBuscando] = useState(false);
    const [guardandoId, setGuardandoId] = useState(null);
    const [ordenPago, setOrdenPago] = useState(null); // orden cuyo pago se está registrando

    const cambiar = (campo) => (e) => setCriterios((previos) => ({ ...previos, [campo]: e.target.value }));

    const buscar = async (e) => {
        e.preventDefault();
        if (criterios.fechaInicio > criterios.fechaFin) {
            Swal.fire("Atención", "La fecha de inicio no puede ser mayor que la fecha fin.", "warning");
            return;
        }
        setBuscando(true);
        try {
            setOrdenes(await listarOrdenes(criterios, token));
        } catch (error) {
            setOrdenes(null);
            Swal.fire("Error", error.message || "No se pudieron obtener las órdenes.", "error");
        } finally {
            setBuscando(false);
        }
    };

    const validar = async (orden, aprobado) => {
        setGuardandoId(orden.id);
        try {
            const actualizada = await validarOrden(orden.id, { aprobado, usuario }, token);
            setOrdenes((previas) => previas?.map((o) => (o.id === orden.id ? actualizada : o)));
        } catch (error) {
            Swal.fire("Error", error.message || "No se pudo guardar la validación.", "error");
        } finally {
            setGuardandoId(null);
        }
    };

    // Si falla, ModalPago muestra el error y sigue abierto
    const guardarPago = async (pago) => {
        const actualizada = await registrarPago(ordenPago.id, { ...pago, usuario }, token);
        setOrdenes((previas) => previas?.map((o) => (o.id === ordenPago.id ? actualizada : o)));
        setOrdenPago(null);
        Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Pago registrado", showConfirmButton: false, timer: 2000 });
    };

    const visibles = (ordenes ?? []).filter((orden) =>
        (!estado || orden.estado === estado) &&
        (!textoOrden.trim() || [orden.orden, orden.norden].some((valor) => String(valor ?? "").includes(textoOrden.trim()))));

    const guias = new Map();
    visibles.forEach((orden) => {
        if (!guias.has(orden.guia)) guias.set(orden.guia, []);
        guias.get(orden.guia).push(orden);
    });

    return (
        <div className="mx-auto w-[95%]">
            <form onSubmit={buscar} className="mb-4 flex flex-wrap items-end gap-4">
                <label className="flex flex-col text-sm font-semibold">
                    Laboratorio
                    <select value={criterios.laboratorio} onChange={cambiar("laboratorio")} className={CAMPO}>
                        {LABORATORIOS.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
                    </select>
                </label>
                <label className="flex flex-col text-sm font-semibold">
                    Fecha inicio
                    <input type="date" required value={criterios.fechaInicio} onChange={cambiar("fechaInicio")} className={CAMPO} />
                </label>
                <label className="flex flex-col text-sm font-semibold">
                    Fecha fin
                    <input type="date" required value={criterios.fechaFin} onChange={cambiar("fechaFin")} className={CAMPO} />
                </label>
                <button type="submit" disabled={buscando} className="rounded bg-primario px-5 py-2 font-semibold text-white shadow disabled:opacity-50">
                    {buscando ? "Buscando..." : "Buscar"}
                </button>
            </form>

            {ordenes && (
                <>
                    <div className="mb-4 flex flex-wrap items-end gap-4 rounded-xl bg-slate-50 p-3">
                        <label className="flex flex-col text-sm font-semibold">
                            Estado
                            <select value={estado} onChange={(e) => setEstado(e.target.value)} className={CAMPO}>
                                <option value="">Todos</option>
                                {Object.entries(ESTADOS).map(([valor, { label }]) => <option key={valor} value={valor}>{label}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col text-sm font-semibold">
                            Orden
                            <input type="search" value={textoOrden} onChange={(e) => setTextoOrden(e.target.value)} placeholder="N° de orden o norden" className={CAMPO} />
                        </label>
                        {(estado || textoOrden) && (
                            <button type="button" onClick={() => { setEstado(""); setTextoOrden(""); }} className="py-2 text-sm font-semibold text-bebe-700 underline">
                                Limpiar filtros
                            </button>
                        )}
                        <span className="ml-auto py-2 text-sm text-gray-500">{visibles.length} de {ordenes.length} órdenes</span>
                    </div>

                    {visibles.length === 0 ? (
                        <p className="py-8 text-center text-gray-500">No hay órdenes para mostrar.</p>
                    ) : (
                        <div className="flex flex-col gap-5">
                            {[...guias].map(([guia, ordenesGuia]) => (
                                <TarjetaValidacion key={guia} guia={guia} ordenes={ordenesGuia} guardandoId={guardandoId} onValidar={validar} onPago={setOrdenPago} />
                            ))}
                        </div>
                    )}
                </>
            )}

            {ordenPago && <ModalPago orden={ordenPago} onGuardar={guardarPago} onClose={() => setOrdenPago(null)} />}
        </div>
    );
}
