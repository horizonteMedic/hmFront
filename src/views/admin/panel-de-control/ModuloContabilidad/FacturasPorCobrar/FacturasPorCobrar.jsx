import { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp } from "@fortawesome/free-solid-svg-icons";
import { useAuthStore } from "../../../../../store/auth";
import { hoyISO } from "../fechas";
import { listarClientes, listarFacturas, registrarCobro } from "./controllerFacturas";
import { DIAS_PROXIMO, TIPOS_CLIENTE, cuotasPendientes, formatoFecha, formatoMonto, resumenDe, saldoDe, situacionDe, sumarDias } from "./facturas";
import ModalCobro from "./ModalCobro";
import ModalSubirFacturas from "./ModalSubirFacturas";
import ModalVerFactura from "./ModalVerFactura";

const CAMPO = "mt-1 rounded border border-gray-300 px-3 py-2 font-normal";
const MAX_SIN_FACTURAS = 5;

const COLORES = {
    VENCIDA: "bg-red-100 text-red-700",
    PROXIMA: "bg-amber-100 text-amber-800",
    AL_DIA: "bg-slate-100 text-slate-700",
    PAGADA: "bg-emerald-100 text-emerald-800",
};

const normalizar = (texto) => String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const etiquetaTipo = (tipo) => TIPOS_CLIENTE.find((t) => t.value === tipo)?.label ?? "";
const vencimientoDe = (factura) => cuotasPendientes(factura)[0]?.fechaVencimiento ?? factura.fechaEmision;

function Indicador({ titulo, resumenes, campo, color = "text-slate-800" }) {
    return (
        <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-sm text-gray-600">{titulo}</span>
            {resumenes.map((resumen) => (
                <strong key={resumen.moneda} className={`block text-xl ${color}`}>{formatoMonto(resumen[campo], resumen.moneda)}</strong>
            ))}
        </div>
    );
}

export default function FacturasPorCobrar() {
    const token = useAuthStore((state) => state.token);
    const usuario = useAuthStore((state) => state.userlogued?.sub ?? "");
    const hoy = hoyISO();

    const [estado, setEstado] = useState("PENDIENTE");
    const [rango, setRango] = useState(() => ({ fechaInicio: sumarDias(hoyISO(), -30), fechaFin: hoyISO() }));
    const [facturas, setFacturas] = useState(null); // null: cargando
    const [error, setError] = useState("");
    const [clientes, setClientes] = useState(null); // null: cargando
    const [errorClientes, setErrorClientes] = useState("");

    const [texto, setTexto] = useState("");
    const [situacion, setSituacion] = useState("");

    const [subiendo, setSubiendo] = useState(false);
    const [porCobrar, setPorCobrar] = useState(null);
    const [abierta, setAbierta] = useState(null);

    const consulta = useRef(0); // solo cuenta la respuesta de la última consulta
    const { fechaInicio, fechaFin } = rango;

    const cargar = useCallback(async () => {
        const actual = ++consulta.current;
        setError("");
        setFacturas(null);
        if (estado === "PAGADA" && !(fechaInicio && fechaFin && fechaInicio <= fechaFin)) {
            setFacturas([]);
            setError("Indique un rango de fechas válido.");
            return;
        }
        try {
            const lista = await listarFacturas({ estado, fechaInicio, fechaFin }, token);
            if (actual === consulta.current) setFacturas(lista);
        } catch (e) {
            if (actual !== consulta.current) return;
            setFacturas([]);
            setError(e.message);
        }
    }, [estado, fechaInicio, fechaFin, token]);

    useEffect(() => {
        cargar();
    }, [cargar]);

    const cargarClientes = useCallback(() => {
        setErrorClientes("");
        listarClientes(token)
            .then(setClientes)
            .catch((e) => setErrorClientes(`${e.message} Sin esa lista no se pueden subir facturas.`));
    }, [token]);

    useEffect(() => {
        cargarClientes();
    }, [cargarClientes]);

    const cambiarEstado = (nuevo) => { setEstado(nuevo); setSituacion(""); };

    // Si falla, ModalCobro muestra el error y sigue abierto
    const cobrar = async (numeroCuota, pago) => {
        await registrarCobro(porCobrar.id, numeroCuota, { ...pago, usuario }, token);
        setPorCobrar(null);
        Swal.fire({ toast: true, position: "top-end", icon: "success", title: "Pago registrado", showConfirmButton: false, timer: 2000 });
        cargar();
    };

    const buscado = normalizar(texto.trim());
    const coincide = (...valores) => valores.some((valor) => normalizar(valor).includes(buscado));

    const delCliente = (facturas ?? []).filter((factura) => !buscado || coincide(factura.razonSocial, factura.rucCliente, factura.numero));
    const visibles = delCliente
        .filter((factura) => !situacion || situacionDe(factura, hoy).clave === situacion)
        .sort((a, b) => vencimientoDe(a).localeCompare(vencimientoDe(b)));
    const resumenes = resumenDe(delCliente, hoy);

    // Empresas o contratas que coinciden con la búsqueda y no tienen facturas en este listado
    const sinFacturas = buscado && facturas && !error
        ? (clientes ?? []).filter((cliente) => coincide(cliente.razonSocial, cliente.ruc) && !facturas.some((f) => f.rucCliente === cliente.ruc && f.tipoCliente === cliente.tipo))
        : [];

    return (
        <div className="mx-auto w-[95%]">
            <div className="mb-4 flex flex-wrap items-end gap-4">
                <label className="flex flex-col text-sm font-semibold">
                    Mostrar
                    <select value={estado} onChange={(e) => cambiarEstado(e.target.value)} className={CAMPO}>
                        <option value="PENDIENTE">Por cobrar</option>
                        <option value="PAGADA">Pagadas</option>
                    </select>
                </label>
                {estado === "PAGADA" && (
                    <>
                        <label className="flex flex-col text-sm font-semibold">
                            Emitidas desde
                            <input type="date" value={fechaInicio} onChange={(e) => setRango({ fechaInicio: e.target.value, fechaFin })} className={CAMPO} />
                        </label>
                        <label className="flex flex-col text-sm font-semibold">
                            Hasta
                            <input type="date" value={fechaFin} onChange={(e) => setRango({ fechaInicio, fechaFin: e.target.value })} className={CAMPO} />
                        </label>
                    </>
                )}
                <label className="flex min-w-[16rem] flex-1 flex-col text-sm font-semibold">
                    Buscar
                    <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Empresa, contrata, RUC o N° de factura" className={CAMPO} />
                </label>
                {estado === "PENDIENTE" && (
                    <label className="flex flex-col text-sm font-semibold">
                        Vencimiento
                        <select value={situacion} onChange={(e) => setSituacion(e.target.value)} className={CAMPO}>
                            <option value="">Todos</option>
                            <option value="VENCIDA">Vencidas</option>
                            <option value="PROXIMA">Vencen en {DIAS_PROXIMO} días</option>
                            <option value="AL_DIA">Más adelante</option>
                        </select>
                    </label>
                )}
                <button type="button" onClick={() => setSubiendo(true)} disabled={!clientes} className="flex items-center gap-2 rounded bg-primario px-5 py-2 font-semibold text-white shadow disabled:opacity-50">
                    <FontAwesomeIcon icon={faFileArrowUp} /> Subir facturas
                </button>
            </div>

            {errorClientes && <p role="alert" className="mb-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">{errorClientes} <button type="button" onClick={cargarClientes} className="font-semibold underline">Reintentar</button></p>}

            {estado === "PENDIENTE" && facturas && !error && (
                <div className="mb-4 grid gap-4 sm:grid-cols-3">
                    <Indicador titulo="Por cobrar" resumenes={resumenes} campo="porCobrar" />
                    <Indicador titulo="Vencido" resumenes={resumenes} campo="vencido" color="text-red-700" />
                    <Indicador titulo={`Vence en ${DIAS_PROXIMO} días`} resumenes={resumenes} campo="proximo" color="text-amber-700" />
                </div>
            )}

            {!facturas && <p className="py-8 text-center text-gray-500">Cargando facturas...</p>}
            {error && (
                <p role="alert" className="py-8 text-center text-red-600">
                    {error} <button type="button" onClick={cargar} className="font-semibold underline">Reintentar</button>
                </p>
            )}
            {facturas && !error && !visibles.length && !sinFacturas.length && <p className="py-8 text-center text-gray-500">No hay facturas para mostrar.</p>}

            {visibles.length > 0 && (
                <div className="relative overflow-x-auto rounded-lg border">
                    <table className="mb-0 w-full text-sm">
                        <thead className="bg-bebe-100 text-left text-bebe-900">
                            <tr>
                                <th className="px-3 py-2">Cliente</th>
                                <th className="px-3 py-2">Factura</th>
                                <th className="px-3 py-2">Vencimiento</th>
                                <th className="px-3 py-2 text-right">{estado === "PAGADA" ? "Neto" : "Por cobrar"}</th>
                                <th className="px-3 py-2">Estado</th>
                                <th className="px-3 py-2"><span className="sr-only">Acciones</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {visibles.map((factura) => {
                                const { clave, texto: textoSituacion } = situacionDe(factura, hoy);
                                const pendientes = cuotasPendientes(factura);
                                const proxima = pendientes[0] ?? factura.cuotas.at(-1);
                                return (
                                    <tr key={factura.id}>
                                        <td className="px-3 py-2">
                                            <strong className="block">{factura.razonSocial}</strong>
                                            <span className="text-xs text-gray-500">{etiquetaTipo(factura.tipoCliente)} · RUC {factura.rucCliente}</span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2">
                                            {factura.numero}
                                            <span className="block text-xs text-gray-500">Emitida {formatoFecha(factura.fechaEmision)}</span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2">
                                            {formatoFecha(proxima?.fechaVencimiento)}
                                            {factura.cuotas.length > 1 && <span className="block text-xs text-gray-500">{factura.cuotas.length - pendientes.length} de {factura.cuotas.length} cuotas pagadas</span>}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{formatoMonto(pendientes.length ? saldoDe(factura) : factura.neto, factura.moneda)}</td>
                                        <td className="px-3 py-2"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${COLORES[clave]}`}>{textoSituacion}</span></td>
                                        <td className="whitespace-nowrap px-3 py-2 text-right">
                                            <button type="button" onClick={() => setAbierta(factura)} className="mr-3 text-bebe-700 underline">Ver</button>
                                            {pendientes.length > 0 && (
                                                <button type="button" onClick={() => setPorCobrar(factura)} className="rounded border border-emerald-600 px-3 py-1 font-semibold text-emerald-700 hover:bg-emerald-50">Registrar pago</button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {sinFacturas.length > 0 && (
                <ul className="m-0 mt-4 list-none p-0 text-sm text-gray-600">
                    {sinFacturas.slice(0, MAX_SIN_FACTURAS).map((cliente) => (
                        <li key={`${cliente.tipo}-${cliente.ruc}-${cliente.razonSocial}`} className="py-1">
                            <strong>{cliente.razonSocial}</strong> ({etiquetaTipo(cliente.tipo)}): {estado === "PAGADA" ? "sin facturas pagadas en estas fechas" : "sin facturas por cobrar"}
                        </li>
                    ))}
                    {sinFacturas.length > MAX_SIN_FACTURAS && <li className="py-1">y {sinFacturas.length - MAX_SIN_FACTURAS} más sin facturas</li>}
                </ul>
            )}

            {subiendo && <ModalSubirFacturas clientes={clientes} token={token} usuario={usuario} onGuardadas={cargar} onClose={() => setSubiendo(false)} />}
            {porCobrar && <ModalCobro factura={porCobrar} onGuardar={cobrar} onClose={() => setPorCobrar(null)} />}
            {abierta && <ModalVerFactura factura={abierta} token={token} onClose={() => setAbierta(null)} />}
        </div>
    );
}
