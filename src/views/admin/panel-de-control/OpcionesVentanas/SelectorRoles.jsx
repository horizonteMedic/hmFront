import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner } from "@fortawesome/free-solid-svg-icons";
import { normalizar } from "./arbolUtils";

const ROLES_SIN_BUSCADOR = 9;

/** estadoDe(idRol): true, false, o null si no se pudo leer ese rol. */
export default function SelectorRoles({ roles, estadoDe, onAlternar, ocupado = () => false }) {
    const [busqueda, setBusqueda] = useState("");
    const visibles = roles.filter((r) => normalizar(r.nombre).includes(normalizar(busqueda)));

    return (
        <div>
            {roles.length > ROLES_SIN_BUSCADOR && (
                <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar rol"
                    aria-label="Buscar rol"
                    className="mb-[8px] w-full max-w-[260px] rounded-lg border border-slate-300 bg-white px-[10px] py-[6px] text-[12px] text-slate-800 focus:border-primario focus:outline-none"
                />
            )}
            <div className="grid max-h-[240px] grid-cols-1 gap-[4px] overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                {visibles.map((rol) => {
                    const estado = estadoDe(rol.idRol);
                    const enCurso = ocupado(rol.idRol);
                    return (
                        <label
                            key={rol.idRol}
                            title={rol.nombre}
                            className={`flex min-w-0 items-center gap-[8px] rounded-lg px-[10px] py-[7px] text-[13px] ${
                                estado === null ? "text-slate-400" : "cursor-pointer text-slate-700 hover:bg-white"
                            } ${estado ? "bg-white font-medium" : ""}`}
                        >
                            {enCurso ? (
                                <FontAwesomeIcon icon={faSpinner} spin className="h-[15px] w-[15px] text-primario" />
                            ) : (
                                <input
                                    type="checkbox"
                                    checked={Boolean(estado)}
                                    disabled={estado === null}
                                    onChange={() => onAlternar(rol.idRol)}
                                    className="h-[15px] w-[15px] flex-shrink-0 accent-[#233245]"
                                />
                            )}
                            <span className="truncate">{rol.nombre}</span>
                            {rol.estado === false && <span className="flex-shrink-0 text-[11px] text-slate-400">(inactivo)</span>}
                        </label>
                    );
                })}
                {visibles.length === 0 && <p className="px-[10px] py-[7px] text-[12px] text-slate-500">Ningún rol coincide.</p>}
            </div>
        </div>
    );
}
