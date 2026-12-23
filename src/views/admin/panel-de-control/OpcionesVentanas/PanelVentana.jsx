import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faSpinner, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import AccionesVentana from "./AccionesVentana";
import CamposVentana from "./CamposVentana";
import { obtenerAncestros, validarNombreVentana } from "./arbolUtils";
import { avisarError, avisarExito, confirmar } from "./avisos";

const valoresDe = (ventana) => ({
    nombre: ventana.nombre ?? "",
    rutaVista: ventana.rutaVista ?? "",
    descripcion: ventana.descripcion ?? "",
    estado: ventana.estado !== false,
    idPadre: ventana.idPadre ?? null,
});

export default function PanelVentana({ ventana, gestion, onSeleccionar, onNuevaHija, onEliminada, onCambiosPendientes }) {
    const { ventanas, accionesPorVentana } = gestion;
    const [pestana, setPestana] = useState("acciones");
    const [valores, setValores] = useState(() => valoresDe(ventana));
    const [guardando, setGuardando] = useState(false);
    const [eliminando, setEliminando] = useState(false);

    const originales = valoresDe(ventana);
    const hayCambios = Object.keys(originales).some((campo) => originales[campo] !== valores[campo]);
    const errorNombre = validarNombreVentana(valores.nombre, valores.idPadre, ventanas, ventana.id);
    const totalAcciones = accionesPorVentana.get(ventana.id)?.length ?? 0;
    const totalHijas = ventanas.filter((v) => v.idPadre === ventana.id).length;

    useEffect(() => setValores(valoresDe(ventana)), [ventana]);
    useEffect(() => {
        onCambiosPendientes(hayCambios);
        return () => onCambiosPendientes(false);
    }, [hayCambios, onCambiosPendientes]);

    let motivoNoEliminar = "";
    if (totalHijas) motivoNoEliminar = "Para eliminarla, primero mueve o elimina sus subventanas.";
    else if (gestion.errorAcciones) motivoNoEliminar = "No se puede eliminar hasta comprobar si tiene acciones.";
    else if (totalAcciones) motivoNoEliminar = "Para eliminarla, primero quita sus acciones.";

    const guardar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        try {
            await gestion.guardarVentana(ventana, valores);
            avisarExito("Cambios guardados");
        } catch (err) {
            avisarError("No se guardaron todos los cambios", err.message);
        } finally {
            setGuardando(false);
        }
    };

    const eliminar = async () => {
        const acepta = await confirmar({
            titulo: `¿Eliminar "${ventana.nombre}"?`,
            texto: "Los roles perderán el acceso a esta ventana. No se puede deshacer.",
            boton: "Eliminar ventana",
            peligro: true,
        });
        if (!acepta) return;
        setEliminando(true);
        try {
            await gestion.borrarVentana(ventana.id);
            avisarExito("Ventana eliminada");
            onEliminada(ventana);
        } catch (err) {
            avisarError("No se eliminó la ventana", err.message);
            setEliminando(false);
        }
    };

    const pestanas = [
        { id: "acciones", label: "Acciones y roles", detalle: totalAcciones || null },
        { id: "datos", label: "Datos de la ventana", detalle: hayCambios ? "sin guardar" : null },
    ];

    return (
        <div>
            <div className="px-[24px] pt-[20px]">
                <nav aria-label="Ubicación" className="flex flex-wrap items-center gap-[6px] text-[12px] text-slate-500">
                    <span>Raíz</span>
                    {obtenerAncestros(ventana, ventanas).map((a) => (
                        <span key={a.id} className="flex items-center gap-[6px]">
                            <span aria-hidden="true">›</span>
                            <button type="button" onClick={() => onSeleccionar(a)} className="hover:text-primario hover:underline">{a.nombre}</button>
                        </span>
                    ))}
                </nav>
                <div className="mt-[6px] flex flex-wrap items-center justify-between gap-[12px]">
                    <div className="flex min-w-0 flex-wrap items-center gap-[10px]">
                        <h2 className="text-[20px] font-semibold leading-tight text-primario">{ventana.nombre}</h2>
                        {ventana.estado === false && (
                            <span className="rounded-full bg-slate-200 px-[10px] py-[2px] text-[12px] font-medium text-slate-700">Deshabilitada</span>
                        )}
                        {ventana.rutaVista && <code className="text-[12px] text-slate-500">{ventana.rutaVista}</code>}
                    </div>
                    <button type="button" onClick={() => onNuevaHija(ventana)} className="rounded-lg border border-slate-300 px-[12px] py-[7px] text-[13px] font-medium text-slate-700 hover:bg-slate-50">
                        <FontAwesomeIcon icon={faPlus} className="mr-[7px] h-[11px]" />
                        Nueva subventana
                    </button>
                </div>
                <div className="mt-[16px] flex gap-[24px] border-b border-slate-200" role="tablist">
                    {pestanas.map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            role="tab"
                            aria-selected={pestana === p.id}
                            onClick={() => setPestana(p.id)}
                            className={`-mb-px border-b-2 pb-[10px] text-[13px] font-medium ${
                                pestana === p.id ? "border-[#fc6b03] text-primario" : "border-transparent text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            {p.label}
                            {p.detalle && <span className="ml-[7px] rounded-full bg-slate-100 px-[8px] py-[1px] text-[11px] text-slate-600">{p.detalle}</span>}
                        </button>
                    ))}
                </div>
            </div>

            <div className="p-[24px]">
                {/* Ambas pestañas siguen montadas para no perder lo escrito al cambiar de una a otra. */}
                <div hidden={pestana !== "acciones"}>
                    <AccionesVentana ventana={ventana} gestion={gestion} />
                </div>
                <form hidden={pestana !== "datos"} onSubmit={guardar}>
                    <CamposVentana
                        prefijo="editar"
                        valores={valores}
                        ventanas={ventanas}
                        idPropio={ventana.id}
                        errorNombre={hayCambios ? errorNombre : ""}
                        avisoNombre={
                            valores.nombre.trim() !== ventana.nombre
                                ? "El código reconoce la ventana por este nombre. Si lo cambias solo aquí, dejará de verse para los usuarios."
                                : ""
                        }
                        onCambiar={(campo, valor) => setValores((v) => ({ ...v, [campo]: valor }))}
                    />
                    <div className="mt-[20px] flex justify-end gap-[10px]">
                        {hayCambios && (
                            <button type="button" onClick={() => setValores(originales)} disabled={guardando} className="rounded-lg px-[16px] py-[9px] text-[13px] font-medium text-slate-600 hover:bg-slate-100">
                                Descartar
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={!hayCambios || Boolean(errorNombre) || guardando}
                            className="rounded-lg bg-primario px-[16px] py-[9px] text-[13px] font-semibold text-white hover:bg-[#2f435c] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {guardando && <FontAwesomeIcon icon={faSpinner} spin className="mr-[8px]" />}
                            Guardar cambios
                        </button>
                    </div>
                    <div className="mt-[28px] flex flex-wrap items-center justify-between gap-[12px] border-t border-slate-200 pt-[18px]">
                        <p className="text-[13px] text-slate-600">{motivoNoEliminar || "Eliminar esta ventana del sistema."}</p>
                        <button
                            type="button"
                            onClick={eliminar}
                            disabled={Boolean(motivoNoEliminar) || eliminando}
                            className="rounded-lg border border-red-300 px-[14px] py-[8px] text-[13px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent"
                        >
                            <FontAwesomeIcon icon={faTrashCan} className="mr-[7px] h-[12px]" />
                            Eliminar ventana
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
