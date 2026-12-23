import { useState } from "react";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp, faPrint } from "@fortawesome/free-solid-svg-icons";
import { useAuthStore } from "../../../../../store/auth";
import { LABORATORIOS, listarOrdenes, registrarPago, validarOrden } from "../controllerContabilidad";
import { hoyISO } from "../fechas";
import { estadoDeGuia, fechaAprobacionDeGuia } from "../guias";
import TarjetaValidacion, { ESTADOS } from "./TarjetaValidacion";
import ModalImprimirGuias from "./ModalImprimirGuias";
import ModalPago from "./ModalPago";
import ModalSubirGuias from "./ModalSubirGuias";
import ModalVerGuia from "./ModalVerGuia";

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
    const [validando, setValidando] = useState(false);
    const [ordenPago, setOrdenPago] = useState(null); // orden cuyo pago se está registrando
    const [subiendoGuias, setSubiendoGuias] = useState(false);
    const [guiaAbierta, setGuiaAbierta] = useState(null); // datos de la guía cuyo PDF se está viendo
    const [guiasAImprimir, setGuiasAImprimir] = useState(null);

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

    // Aprobar o no aprobar una orden se aplica a todas las pendientes de su guía (el backend valida una por una)
    const validar = async (orden, aprobado) => {
        const pendientes = orden.guia ? ordenesDeGuia(orden.guia).filter((o) => o.estado === "PENDIENTE") : [orden];
        if (pendientes.length > 1) {
            const { isConfirmed } = await Swal.fire({
                title: `¿${aprobado ? "Aprobar" : "No aprobar"} la guía ${orden.guia}?`,
                text: `Se aplicará a sus ${pendientes.length} órdenes pendientes y no se puede deshacer.`,
                icon: "question",
                showCancelButton: true,
                confirmButtonText: aprobado ? "Aprobar todas" : "No aprobar todas",
                cancelButtonText: "Cancelar",
            });
            if (!isConfirmed) return;
        }

        setValidando(true);
        const actualizadas = new Map();
        const fallos = [];
        for (const pendiente of pendientes) {
            try {
                actualizadas.set(pendiente.id, await validarOrden(pendiente.id, { aprobado, usuario }, token));
            } catch (error) {
                fallos.push(`Orden ${pendiente.orden}: ${error.message || "no se pudo guardar la validación."}`);
            }
        }
        setOrdenes((previas) => previas?.map((o) => actualizadas.get(o.id) ?? o));
        setValidando(false);
        if (fallos.length) {
            Swal.fire("Error", `Se guardaron ${actualizadas.size} de ${pendientes.length} órdenes. ${fallos.join(" ")}`, "error");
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

    // Con todas las órdenes de la guía, no solo las que dejan ver los filtros
    const ordenesDeGuia = (guia) => ordenes.filter((orden) => orden.guia === guia);

    const datosPdf = (guia) => {
        const todas = ordenesDeGuia(guia);
        return {
            guia,
            laboratorio: todas[0].laboratorio,
            aprobada: estadoDeGuia(todas) === "APROBADO",
            fechaAprobacion: fechaAprobacionDeGuia(todas),
            fechaGuia: todas[0].fechaRegistroLaboratorio,
        };
    };

    const aprobadas = [...guias.keys()].filter((guia) => guia && estadoDeGuia(ordenesDeGuia(guia)) === "APROBADO");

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
                <button type="button" onClick={() => setSubiendoGuias(true)} className="ml-auto flex items-center gap-2 rounded border border-bebe-300 px-4 py-2 font-semibold text-bebe-800 shadow-sm hover:bg-bebe-50">
                    <FontAwesomeIcon icon={faFileArrowUp} /> Subir PDF de guías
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
                        <button
                            type="button"
                            disabled={!aprobadas.length}
                            onClick={() => setGuiasAImprimir(aprobadas.map(datosPdf))}
                            className="flex items-center gap-2 rounded bg-primario px-4 py-2 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <FontAwesomeIcon icon={faPrint} /> Imprimir aprobadas ({aprobadas.length})
                        </button>
                    </div>

                    {visibles.length === 0 ? (
                        <p className="py-8 text-center text-gray-500">No hay órdenes para mostrar.</p>
                    ) : (
                        <div className="flex flex-col gap-5">
                            {[...guias].map(([guia, ordenesGuia]) => (
                                <TarjetaValidacion
                                    key={guia}
                                    guia={guia}
                                    estadoGuia={estadoDeGuia(ordenesDeGuia(guia))}
                                    ordenes={ordenesGuia}
                                    validando={validando}
                                    onValidar={validar}
                                    onPago={setOrdenPago}
                                    onVerPdf={() => setGuiaAbierta(datosPdf(guia))}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}

            {ordenPago && <ModalPago orden={ordenPago} onGuardar={guardarPago} onClose={() => setOrdenPago(null)} />}
            {subiendoGuias && <ModalSubirGuias laboratorio={criterios.laboratorio} token={token} onClose={() => setSubiendoGuias(false)} />}
            {guiaAbierta && <ModalVerGuia {...guiaAbierta} token={token} onClose={() => setGuiaAbierta(null)} />}
            {guiasAImprimir && <ModalImprimirGuias guias={guiasAImprimir} token={token} onClose={() => setGuiasAImprimir(null)} />}
        </div>
    );
}
