import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBolt, faChevronDown, faPlus, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import FormNuevaAccion from "./FormNuevaAccion";
import SelectorRoles from "./SelectorRoles";
import { avisarError, avisarExito, confirmar } from "./avisos";

export default function AccionesVentana({ ventana, gestion }) {
    const { roles, catalogo, cargandoAccesos, errorAcciones, rolTieneAccion } = gestion;
    const acciones = gestion.accionesPorVentana.get(ventana.id) ?? [];
    const [agregando, setAgregando] = useState(false);
    const [abierta, setAbierta] = useState(null);
    const [enCurso, setEnCurso] = useState(() => new Set());
    const [quitando, setQuitando] = useState(null);

    if (errorAcciones) {
        return (
            <div className="rounded-xl bg-red-50 p-[20px] text-[13px] text-red-700">
                <p className="font-semibold">No se pudieron cargar las acciones</p>
                <p className="mt-[4px]">{errorAcciones}</p>
                <button type="button" onClick={gestion.recargar} className="mt-[12px] rounded-lg bg-red-700 px-[14px] py-[7px] font-medium text-white hover:bg-red-800">
                    Reintentar
                </button>
            </div>
        );
    }

    const rolesIlegibles = cargandoAccesos ? [] : roles.filter((r) => rolTieneAccion(r.idRol, ventana, "") === null);

    const agregar = async (datos) => {
        const fallidos = await gestion.agregarAccion(ventana, datos);
        setAgregando(false);
        if (fallidos.length) {
            avisarError("Acción agregada, pero faltan roles", `No se pudo dar acceso a: ${fallidos.join(", ")}. Inténtalo desde la lista de roles.`);
        } else {
            avisarExito("Acción agregada");
        }
    };

    const alternarRol = async (idRol, namePermiso) => {
        const clave = `${idRol}|${namePermiso}`;
        const activar = !rolTieneAccion(idRol, ventana, namePermiso);
        setEnCurso((previos) => new Set(previos).add(clave));
        try {
            await gestion.cambiarAcceso(idRol, ventana, namePermiso, activar);
        } catch (e) {
            avisarError(activar ? "No se dio el acceso" : "No se quitó el acceso", e.message);
        } finally {
            setEnCurso((previos) => {
                const nuevos = new Set(previos);
                nuevos.delete(clave);
                return nuevos;
            });
        }
    };

    const quitar = async (vinculo, rolesConAcceso) => {
        const partes = [
            rolesConAcceso.length
                ? `La perderán estos roles: ${rolesConAcceso.map((r) => r.nombre).join(", ")}.`
                : "Ningún rol la tiene asignada.",
        ];
        if (rolesIlegibles.length) partes.push(`No se pudo comprobar: ${rolesIlegibles.map((r) => r.nombre).join(", ")}.`);
        partes.push("Seguirá disponible en el catálogo.");
        const acepta = await confirmar({
            titulo: `¿Quitar "${vinculo.namePermiso}" de ${ventana.nombre}?`,
            texto: partes.join(" "),
            boton: "Quitar acción",
            peligro: true,
        });
        if (!acepta) return;
        setQuitando(vinculo.id);
        try {
            await gestion.quitarAccion(ventana, vinculo);
            avisarExito("Acción quitada de la ventana");
        } catch (e) {
            avisarError("No se completó el cambio", `${e.message} Algunos roles pueden haber perdido ya la acción.`);
        } finally {
            setQuitando(null);
        }
    };

    return (
        <div>
            <div className="mb-[16px] flex flex-wrap items-start justify-between gap-[12px]">
                <p className="max-w-[520px] text-[13px] text-slate-600">
                    Marca qué roles pueden usar cada acción. Los cambios se guardan al instante y cada usuario los verá al volver a iniciar sesión.
                    El rol también necesita acceso a la ventana, que se asigna en el módulo Roles.
                </p>
                {!agregando && (
                    <button type="button" onClick={() => setAgregando(true)} className="flex-shrink-0 rounded-lg bg-[#fc6b03] px-[14px] py-[8px] text-[13px] font-semibold text-white hover:bg-[#e45f00]">
                        <FontAwesomeIcon icon={faPlus} className="mr-[7px] h-[12px]" />
                        Agregar acción
                    </button>
                )}
            </div>

            {agregando && (
                <FormNuevaAccion
                    catalogo={catalogo}
                    accionesActuales={acciones}
                    roles={roles}
                    onAgregar={agregar}
                    onCancelar={() => setAgregando(false)}
                />
            )}

            {rolesIlegibles.length > 0 && (
                <div className="mb-[12px] flex flex-wrap items-center justify-between gap-[8px] rounded-lg bg-amber-50 px-[14px] py-[10px] text-[13px] text-amber-800">
                    <span>No se pudieron leer los accesos de {rolesIlegibles.length === 1 ? "1 rol" : `${rolesIlegibles.length} roles`}.</span>
                    <button type="button" onClick={gestion.recargarAccesos} className="font-semibold underline">Reintentar</button>
                </div>
            )}

            {acciones.length === 0 && !agregando && (
                <div className="rounded-xl border border-dashed border-slate-300 px-[20px] py-[40px] text-center">
                    <FontAwesomeIcon icon={faBolt} className="h-[24px] text-slate-300" />
                    <p className="mt-[10px] text-[14px] font-semibold text-slate-700">Esta ventana no tiene acciones</p>
                    <p className="mt-[4px] text-[13px] text-slate-500">Agrega una para controlar qué puede hacer cada rol dentro de ella.</p>
                </div>
            )}

            {acciones.length > 0 && (
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                    {acciones.map((vinculo) => {
                        const { id, namePermiso } = vinculo;
                        const expandida = abierta === id;
                        const descripcion = catalogo.find((a) => a.namePermiso === namePermiso)?.descripcion;
                        const conAcceso = roles.filter((r) => rolTieneAccion(r.idRol, ventana, namePermiso));
                        return (
                            <li key={id} className={quitando === id ? "pointer-events-none opacity-50" : ""}>
                                <div className="flex items-center">
                                    <button
                                        type="button"
                                        onClick={() => setAbierta(expandida ? null : id)}
                                        aria-expanded={expandida}
                                        className="flex min-w-0 flex-1 items-center gap-[12px] px-[16px] py-[12px] text-left hover:bg-slate-50"
                                    >
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[14px] font-medium text-slate-800">{namePermiso}</span>
                                            {descripcion && <span className="block truncate text-[12px] text-slate-500">{descripcion}</span>}
                                        </span>
                                        <span className={`flex-shrink-0 rounded-full px-[10px] py-[2px] text-[12px] font-medium ${conAcceso.length ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
                                            {cargandoAccesos ? "Cargando…" : conAcceso.length === 1 ? "1 rol" : `${conAcceso.length} roles`}
                                        </span>
                                        <FontAwesomeIcon icon={faChevronDown} className={`h-[11px] text-slate-400 transition-transform ${expandida ? "rotate-180" : ""}`} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => quitar(vinculo, conAcceso)}
                                        disabled={cargandoAccesos}
                                        aria-label={`Quitar ${namePermiso} de la ventana`}
                                        title="Quitar de la ventana"
                                        className="mr-[8px] rounded-lg p-[10px] text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                    >
                                        <FontAwesomeIcon icon={faTrashCan} className="h-[14px]" />
                                    </button>
                                </div>
                                {expandida && (
                                    <div className="bg-slate-50 px-[16px] py-[12px]">
                                        {cargandoAccesos ? (
                                            <p className="text-[13px] text-slate-500">Leyendo los accesos de cada rol…</p>
                                        ) : (
                                            <SelectorRoles
                                                roles={roles}
                                                estadoDe={(idRol) => rolTieneAccion(idRol, ventana, namePermiso)}
                                                ocupado={(idRol) => enCurso.has(`${idRol}|${namePermiso}`)}
                                                onAlternar={(idRol) => alternarRol(idRol, namePermiso)}
                                            />
                                        )}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
