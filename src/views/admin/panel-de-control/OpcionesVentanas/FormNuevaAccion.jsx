import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner } from "@fortawesome/free-solid-svg-icons";
import { claseCampo, claseEtiqueta } from "./CamposVentana";
import SelectorRoles from "./SelectorRoles";
import { normalizar } from "./arbolUtils";

const MAX_SUGERENCIAS = 6;

export default function FormNuevaAccion({ catalogo, accionesActuales, roles, onAgregar, onCancelar }) {
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [idRoles, setIdRoles] = useState(() => new Set());
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");

    const buscado = normalizar(nombre);
    const yaIncluidas = new Set(accionesActuales.map((a) => normalizar(a.namePermiso)));
    const existente = catalogo.find((a) => normalizar(a.namePermiso) === buscado);
    const sugerencias = existente
        ? []
        : catalogo
            .filter((a) => !yaIncluidas.has(normalizar(a.namePermiso)) && normalizar(a.namePermiso).includes(buscado))
            .slice(0, MAX_SUGERENCIAS);

    let errorNombre = "";
    if (yaIncluidas.has(buscado)) errorNombre = "Esta ventana ya tiene esa acción.";
    // El nombre viaja en la URL al editar o eliminar, y el backend rechaza estos caracteres.
    else if (!existente && /[/\\;%]/.test(nombre)) errorNombre = "El nombre no puede llevar / \\ ; ni %.";

    const alternarRol = (idRol) =>
        setIdRoles((previos) => {
            const nuevos = new Set(previos);
            if (!nuevos.delete(idRol)) nuevos.add(idRol);
            return nuevos;
        });

    const enviar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setError("");
        try {
            await onAgregar({ nombre, descripcion, idRoles: [...idRoles] });
        } catch (err) {
            setError(err.message);
            setGuardando(false);
        }
    };

    return (
        <form onSubmit={enviar} className="mb-[16px] space-y-[16px] rounded-xl border border-slate-300 bg-slate-50 p-[18px]">
            <div>
                <label htmlFor="accion-nombre" className={claseEtiqueta}>Nombre de la acción</label>
                <input
                    id="accion-nombre"
                    autoFocus
                    autoComplete="off"
                    maxLength={100}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Matriz Hidrandina"
                    className={claseCampo}
                />
                {errorNombre && <p className="mt-[5px] text-[12px] text-red-600">{errorNombre}</p>}
                {!errorNombre && existente && (
                    <p className="mt-[5px] text-[12px] text-slate-600">
                        Ya está en el catálogo{existente.descripcion ? `: ${existente.descripcion}` : ""}. Se reutilizará en esta ventana.
                    </p>
                )}
                {!errorNombre && !existente && (
                    <p className="mt-[5px] text-[12px] text-slate-500">
                        Debe ser idéntico al nombre que usa el código. Después no se puede cambiar.
                    </p>
                )}
                {sugerencias.length > 0 && (
                    <div className="mt-[8px] flex flex-wrap items-center gap-[6px]">
                        <span className="text-[12px] text-slate-500">Del catálogo:</span>
                        {sugerencias.map((a) => (
                            <button
                                key={a.namePermiso}
                                type="button"
                                title={a.descripcion}
                                onClick={() => setNombre(a.namePermiso)}
                                className="rounded-full border border-slate-300 bg-white px-[10px] py-[3px] text-[12px] text-slate-700 hover:border-primario"
                            >
                                {a.namePermiso}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {!existente && (
                <div>
                    <label htmlFor="accion-descripcion" className={claseEtiqueta}>Descripción (opcional)</label>
                    <input
                        id="accion-descripcion"
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        placeholder="Qué permite hacer"
                        className={claseCampo}
                    />
                </div>
            )}

            <div>
                <p className={claseEtiqueta}>Dar acceso a estos roles (opcional)</p>
                <SelectorRoles roles={roles} estadoDe={(idRol) => idRoles.has(idRol)} onAlternar={alternarRol} />
            </div>

            {error && <p role="alert" className="rounded-lg bg-red-50 px-[12px] py-[10px] text-[13px] text-red-700">{error}</p>}

            <div className="flex justify-end gap-[10px]">
                <button type="button" onClick={onCancelar} disabled={guardando} className="rounded-lg px-[16px] py-[9px] text-[13px] font-medium text-slate-600 hover:bg-slate-200">
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={guardando || !buscado || Boolean(errorNombre)}
                    className="rounded-lg bg-primario px-[16px] py-[9px] text-[13px] font-semibold text-white hover:bg-[#2f435c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {guardando && <FontAwesomeIcon icon={faSpinner} spin className="mr-[8px]" />}
                    Agregar acción
                </button>
            </div>
        </form>
    );
}
