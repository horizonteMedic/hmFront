import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faPen, faSpinner, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { claseCampo } from "./CamposVentana";
import { normalizar } from "./arbolUtils";
import { avisarError, avisarExito, confirmar } from "./avisos";

export default function CatalogoAcciones({ gestion, onIrAVentana }) {
    const { catalogo, vinculos, ventanas, errorAcciones } = gestion;
    const [busqueda, setBusqueda] = useState("");
    const [soloSinUsar, setSoloSinUsar] = useState(false);
    const [editando, setEditando] = useState(null); // { namePermiso, descripcion }
    const [ocupada, setOcupada] = useState(null);

    const filas = useMemo(() => {
        const porId = new Map(ventanas.map((v) => [v.id, v]));
        const usos = new Map();
        vinculos.forEach((v) => {
            const ventana = porId.get(v.idOpcionInterfaz) ?? { id: v.idOpcionInterfaz, nombre: `Ventana ${v.idOpcionInterfaz}`, perdida: true };
            usos.set(v.namePermiso, [...(usos.get(v.namePermiso) ?? []), ventana]);
        });
        return catalogo
            .map((a) => ({ ...a, usos: usos.get(a.namePermiso) ?? [] }))
            .sort((a, b) => a.namePermiso.localeCompare(b.namePermiso));
    }, [catalogo, vinculos, ventanas]);

    if (errorAcciones) {
        return (
            <div className="p-[40px] text-center text-[13px] text-red-700">
                <p className="font-semibold">No se pudo cargar el catálogo</p>
                <p className="mt-[4px]">{errorAcciones}</p>
                <button type="button" onClick={gestion.recargar} className="mt-[12px] rounded-lg bg-red-700 px-[14px] py-[7px] font-medium text-white hover:bg-red-800">Reintentar</button>
            </div>
        );
    }

    const texto = normalizar(busqueda);
    const visibles = filas.filter(
        (a) =>
            (!soloSinUsar || a.usos.length === 0) &&
            (normalizar(a.namePermiso).includes(texto) ||
                normalizar(a.descripcion).includes(texto) ||
                a.usos.some((v) => normalizar(v.nombre).includes(texto)))
    );

    const guardar = async (e) => {
        e.preventDefault();
        setOcupada(editando.namePermiso);
        try {
            await gestion.editarDescripcionAccion(editando.namePermiso, editando.descripcion);
            setEditando(null);
            avisarExito("Descripción actualizada");
        } catch (err) {
            avisarError("No se guardó la descripción", err.message);
        } finally {
            setOcupada(null);
        }
    };

    const eliminar = async (accion) => {
        const acepta = await confirmar({
            titulo: `¿Eliminar "${accion.namePermiso}" del catálogo?`,
            texto: "Ninguna ventana la usa. No se puede deshacer.",
            boton: "Eliminar acción",
            peligro: true,
        });
        if (!acepta) return;
        setOcupada(accion.namePermiso);
        try {
            await gestion.eliminarAccion(accion.namePermiso);
            avisarExito("Acción eliminada");
        } catch (err) {
            avisarError("No se eliminó la acción", err.message);
        } finally {
            setOcupada(null);
        }
    };

    return (
        <div className="p-[24px]">
            <p className="mb-[14px] max-w-[640px] text-[13px] text-slate-600">
                Todas las acciones que existen en el sistema. Para crear una, abre la ventana donde se usará y elige “Agregar acción”.
            </p>
            <div className="mb-[14px] flex flex-wrap items-center gap-[14px]">
                <div className="relative w-full max-w-[340px]">
                    <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute left-[12px] top-1/2 h-[13px] -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar acción o ventana"
                        aria-label="Buscar acción o ventana"
                        className={`${claseCampo} !pl-[34px]`}
                    />
                </div>
                <label className="flex cursor-pointer items-center gap-[8px] text-[13px] text-slate-700">
                    <input type="checkbox" checked={soloSinUsar} onChange={(e) => setSoloSinUsar(e.target.checked)} className="h-[15px] w-[15px] accent-[#233245]" />
                    Solo sin usar
                </label>
                <span className="ml-auto text-[12px] text-slate-500">{visibles.length} de {filas.length} acciones</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[720px] text-left text-[13px] text-slate-700">
                    <thead className="bg-slate-50 text-[12px] text-slate-600">
                        <tr>
                            <th className="px-[16px] py-[10px] font-semibold">Acción</th>
                            <th className="px-[16px] py-[10px] font-semibold">Descripción</th>
                            <th className="px-[16px] py-[10px] font-semibold">Ventanas que la usan</th>
                            <th className="px-[16px] py-[10px]"><span className="sr-only">Opciones</span></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {visibles.map((a) => (
                            <tr key={a.namePermiso} className="align-top">
                                <td className="px-[16px] py-[12px] font-medium text-slate-800">{a.namePermiso}</td>
                                <td className="px-[16px] py-[12px]">
                                    {editando?.namePermiso === a.namePermiso ? (
                                        <form onSubmit={guardar} className="flex items-center gap-[6px]">
                                            <input
                                                autoFocus
                                                aria-label={`Descripción de ${a.namePermiso}`}
                                                value={editando.descripcion}
                                                onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })}
                                                onKeyDown={(e) => e.key === "Escape" && setEditando(null)}
                                                className={claseCampo}
                                            />
                                            <button type="submit" disabled={ocupada === a.namePermiso} className="rounded-lg bg-primario px-[12px] py-[8px] font-medium text-white">
                                                {ocupada === a.namePermiso ? <FontAwesomeIcon icon={faSpinner} spin /> : "Guardar"}
                                            </button>
                                            <button type="button" onClick={() => setEditando(null)} className="px-[8px] py-[8px] text-slate-500 hover:text-slate-800">Cancelar</button>
                                        </form>
                                    ) : (
                                        a.descripcion || <span className="text-slate-400">Sin descripción</span>
                                    )}
                                </td>
                                <td className="px-[16px] py-[12px]">
                                    <div className="flex flex-wrap gap-[6px]">
                                        {a.usos.length === 0 && <span className="text-slate-400">Sin usar</span>}
                                        {a.usos.map((v) => (
                                            <button
                                                key={v.id}
                                                type="button"
                                                disabled={v.perdida}
                                                onClick={() => onIrAVentana(v)}
                                                className="rounded-full bg-slate-100 px-[10px] py-[2px] text-[12px] text-slate-700 enabled:hover:bg-primario enabled:hover:text-white"
                                            >
                                                {v.nombre}
                                            </button>
                                        ))}
                                    </div>
                                </td>
                                <td className="whitespace-nowrap px-[12px] py-[6px] text-right">
                                    <button
                                        type="button"
                                        onClick={() => setEditando({ namePermiso: a.namePermiso, descripcion: a.descripcion ?? "" })}
                                        aria-label={`Editar descripción de ${a.namePermiso}`}
                                        title="Editar descripción"
                                        className="rounded-lg p-[9px] text-slate-400 hover:bg-slate-100 hover:text-primario"
                                    >
                                        <FontAwesomeIcon icon={faPen} className="h-[13px]" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => eliminar(a)}
                                        disabled={a.usos.length > 0 || ocupada === a.namePermiso}
                                        aria-label={`Eliminar ${a.namePermiso}`}
                                        title={a.usos.length ? "Quítala primero de sus ventanas" : "Eliminar del catálogo"}
                                        className="rounded-lg p-[9px] text-slate-400 enabled:hover:bg-red-50 enabled:hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <FontAwesomeIcon icon={faTrashCan} className="h-[13px]" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {visibles.length === 0 && (
                            <tr><td colSpan={4} className="px-[16px] py-[36px] text-center text-slate-500">
                                {filas.length ? "Ninguna acción coincide." : "Aún no hay acciones registradas."}
                            </td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
