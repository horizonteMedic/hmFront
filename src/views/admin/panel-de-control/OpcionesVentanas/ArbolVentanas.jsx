import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faBolt, faChevronRight, faFolder, faFolderOpen, faMagnifyingGlass, faWindowMaximize, faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { construirArbol, normalizar, obtenerAncestros, obtenerDescendientes } from "./arbolUtils";

const FILTROS = [
    { id: "todas", label: "Todas" },
    { id: "conAcciones", label: "Con acciones" },
    { id: "inactivas", label: "Deshabilitadas" },
];

const Nodo = ({ nodo, nivel, arbol }) => {
    const { item, hijos } = nodo;
    const { abiertos, visibles, forzarAbierto, seleccionadaId, accionesPorVentana, arrastrada, destino } = arbol;
    if (visibles && !visibles.has(item.id)) return null;

    const tieneHijos = hijos.length > 0;
    const abierto = tieneHijos && (forzarAbierto || abiertos.has(item.id));
    const seleccionada = seleccionadaId === item.id;
    const acciones = accionesPorVentana.get(item.id)?.length ?? 0;
    const esDestino = destino === item.id;

    return (
        <li>
            <div
                draggable
                onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(item.id));
                    arbol.iniciarArrastre(item);
                }}
                onDragEnd={arbol.terminarArrastre}
                onDragOver={(e) => arbol.sobreDestino(e, item.id)}
                onDrop={(e) => arbol.soltar(e, item)}
                style={{ paddingLeft: nivel * 18 }}
                className={`flex items-center rounded-lg transition-colors ${
                    esDestino
                        ? "bg-orange-50 ring-2 ring-inset ring-[#fc6b03]"
                        : seleccionada
                            ? "bg-primario text-white"
                            : "text-slate-700 hover:bg-slate-100"
                } ${arrastrada?.id === item.id ? "opacity-40" : ""}`}
            >
                {tieneHijos ? (
                    <button
                        type="button"
                        onClick={() => arbol.alternar(item.id)}
                        aria-expanded={abierto}
                        aria-label={`${abierto ? "Contraer" : "Expandir"} ${item.nombre}`}
                        className="flex h-[34px] w-[28px] flex-shrink-0 items-center justify-center rounded-md"
                    >
                        <FontAwesomeIcon icon={faChevronRight} className={`h-[10px] transition-transform ${abierto ? "rotate-90" : ""}`} />
                    </button>
                ) : (
                    <span className="w-[28px] flex-shrink-0" />
                )}
                <button
                    type="button"
                    onClick={() => arbol.seleccionar(item)}
                    aria-current={seleccionada ? "true" : undefined}
                    title={item.rutaVista ? `${item.nombre} (${item.rutaVista})` : item.nombre}
                    className="flex min-w-0 flex-1 items-center gap-[8px] py-[8px] pr-[10px] text-left text-[13px]"
                >
                    <FontAwesomeIcon
                        icon={tieneHijos ? (abierto ? faFolderOpen : faFolder) : faWindowMaximize}
                        className={`w-[14px] flex-shrink-0 ${seleccionada ? "text-white/80" : tieneHijos ? "text-primario" : "text-slate-400"}`}
                    />
                    <span className={`truncate ${tieneHijos ? "font-semibold" : ""} ${item.estado === false ? "line-through opacity-70" : ""}`}>
                        {item.nombre}
                    </span>
                    {acciones > 0 && (
                        <span
                            title={`${acciones} ${acciones === 1 ? "acción" : "acciones"}`}
                            className={`ml-auto flex flex-shrink-0 items-center gap-[4px] rounded-full px-[8px] py-[1px] text-[11px] font-semibold ${
                                seleccionada ? "bg-white/20 text-white" : "bg-orange-100 text-orange-800"
                            }`}
                        >
                            <FontAwesomeIcon icon={faBolt} className="h-[9px]" />
                            {acciones}
                        </span>
                    )}
                </button>
            </div>
            {abierto && (
                <ul>
                    {hijos.map((hijo) => <Nodo key={hijo.item.id} nodo={hijo} nivel={nivel + 1} arbol={arbol} />)}
                </ul>
            )}
        </li>
    );
};

export default function ArbolVentanas({ ventanas, accionesPorVentana, seleccionada, onSeleccionar, onMover }) {
    const [busqueda, setBusqueda] = useState("");
    const [filtro, setFiltro] = useState("todas");
    const [abiertos, setAbiertos] = useState(() => new Set());
    const [revelada, setRevelada] = useState(null);
    const [arrastrada, setArrastrada] = useState(null);
    const [destino, setDestino] = useState(null);

    const raices = useMemo(() => construirArbol(ventanas), [ventanas]);
    const filtrando = busqueda.trim() !== "" || filtro !== "todas";

    // Al seleccionar desde fuera del árbol (catálogo, alta) o mover la ventana se abre la rama que la contiene.
    const ubicacion = seleccionada ? `${seleccionada.id}|${seleccionada.idPadre}` : null;
    if (ubicacion && revelada !== ubicacion) {
        setRevelada(ubicacion);
        setAbiertos((previos) => new Set([...previos, ...obtenerAncestros(seleccionada, ventanas).map((v) => v.id)]));
    }

    const coincidencias = useMemo(() => {
        if (!filtrando) return null;
        const texto = normalizar(busqueda);
        return ventanas.filter((v) => {
            if (filtro === "conAcciones" && !accionesPorVentana.has(v.id)) return false;
            if (filtro === "inactivas" && v.estado !== false) return false;
            return (
                !texto ||
                normalizar(v.nombre).includes(texto) ||
                normalizar(v.rutaVista).includes(texto) ||
                (accionesPorVentana.get(v.id) ?? []).some((a) => normalizar(a.namePermiso).includes(texto))
            );
        });
    }, [filtrando, busqueda, filtro, ventanas, accionesPorVentana]);

    const visibles = useMemo(
        () => coincidencias && new Set(coincidencias.flatMap((v) => [v.id, ...obtenerAncestros(v, ventanas).map((a) => a.id)])),
        [coincidencias, ventanas]
    );

    const prohibidos = useMemo(
        () => new Set(arrastrada ? [arrastrada.id, ...obtenerDescendientes(arrastrada.id, ventanas).map((v) => v.id)] : []),
        [arrastrada, ventanas]
    );

    const terminarArrastre = () => {
        setArrastrada(null);
        setDestino(null);
    };

    const arbol = {
        abiertos, visibles, forzarAbierto: filtrando, seleccionadaId: seleccionada?.id, accionesPorVentana, arrastrada, destino,
        seleccionar: onSeleccionar,
        alternar: (id) =>
            setAbiertos((previos) => {
                const nuevos = new Set(previos);
                if (!nuevos.delete(id)) nuevos.add(id);
                return nuevos;
            }),
        iniciarArrastre: setArrastrada,
        terminarArrastre,
        sobreDestino: (e, id) => {
            if (!arrastrada || prohibidos.has(id)) {
                setDestino(null);
                return;
            }
            e.preventDefault();
            setDestino(id);
        },
        soltar: (e, padre) => {
            e.preventDefault();
            const ventana = arrastrada;
            terminarArrastre();
            if (ventana && !prohibidos.has(padre?.id) && (ventana.idPadre ?? null) !== (padre?.id ?? null)) onMover(ventana, padre);
        },
    };

    const conHijos = () => new Set(ventanas.map((v) => v.idPadre).filter((id) => id != null));

    return (
        <div className="flex h-full flex-col">
            <div className="space-y-[10px] border-b border-slate-200 p-[16px]">
                <div className="relative">
                    <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute left-[12px] top-1/2 h-[13px] -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar ventana, ruta o acción"
                        aria-label="Buscar ventana, ruta o acción"
                        className="w-full rounded-lg border border-slate-300 py-[9px] pl-[34px] pr-[34px] text-[13px] text-slate-800 focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/20"
                    />
                    {busqueda && (
                        <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda" className="absolute right-[6px] top-1/2 -translate-y-1/2 p-[7px] text-slate-400 hover:text-slate-700">
                            <FontAwesomeIcon icon={faXmark} className="h-[13px]" />
                        </button>
                    )}
                </div>
                <div className="flex flex-wrap gap-[6px]">
                    {FILTROS.map((f) => (
                        <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltro(f.id)}
                            aria-pressed={filtro === f.id}
                            className={`rounded-full px-[12px] py-[4px] text-[12px] font-medium transition-colors ${
                                filtro === f.id ? "bg-primario text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex items-center justify-between px-[16px] py-[8px] text-[12px] text-slate-500">
                <span>{filtrando ? `${coincidencias.length} de ${ventanas.length}` : ventanas.length} ventanas</span>
                {!filtrando && (
                    <span className="flex gap-[12px]">
                        <button type="button" className="hover:text-primario hover:underline" onClick={() => setAbiertos(conHijos())}>Expandir todo</button>
                        <button type="button" className="hover:text-primario hover:underline" onClick={() => setAbiertos(new Set())}>Contraer</button>
                    </span>
                )}
            </div>

            <div className="h-[420px] overflow-y-auto px-[10px] pb-[16px] lg:h-[600px]">
                {arrastrada && arrastrada.idPadre != null && (
                    <div
                        onDragOver={(e) => arbol.sobreDestino(e, "raiz")}
                        onDrop={(e) => arbol.soltar(e, null)}
                        className={`sticky top-0 z-10 mb-[6px] rounded-lg border-2 border-dashed p-[10px] text-center text-[12px] ${
                            destino === "raiz" ? "border-[#fc6b03] bg-orange-50 text-orange-800" : "border-slate-300 bg-white text-slate-500"
                        }`}
                    >
                        Soltar aquí para llevarla a la raíz
                    </div>
                )}
                {coincidencias?.length === 0 || ventanas.length === 0 ? (
                    <p className="px-[10px] py-[40px] text-center text-[13px] text-slate-500">
                        {ventanas.length === 0 ? "Aún no hay ventanas registradas." : "Ninguna ventana coincide con la búsqueda."}
                    </p>
                ) : (
                    <ul>{raices.map((nodo) => <Nodo key={nodo.item.id} nodo={nodo} nivel={0} arbol={arbol} />)}</ul>
                )}
            </div>
        </div>
    );
}
