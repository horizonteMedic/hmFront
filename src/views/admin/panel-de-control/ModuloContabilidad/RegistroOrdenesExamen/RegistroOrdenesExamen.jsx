import { useRef, useState } from "react";
import Swal from "sweetalert2";
import { useAuthStore } from "../../../../../store/auth";
import { leerExcelSynlab } from "./leerExcel";
import { LABORATORIOS, obtenerNordenPorDocumentos, registrarOrdenes } from "../controllerContabilidad";
import { mismoDni } from "../CheckDni";
import { construirRegistro } from "./construirRegistro";
import CeldaNorden from "./CeldaNorden";
import TarjetaGuia from "./TarjetaGuia";
import ModalBuscarNorden from "./ModalBuscarNorden";
import { esDeOtraSede } from "./sedes";

const BOTON = "rounded px-4 py-2 font-semibold shadow disabled:cursor-not-allowed disabled:opacity-50";

export default function RegistroOrdenesExamen() {
    const token = useAuthStore((state) => state.token);
    const usuario = useAuthStore((state) => state.userlogued?.sub ?? "");
    const [guardando, setGuardando] = useState(false);
    const [laboratorio, setLaboratorio] = useState(LABORATORIOS[0].value);
    const [archivo, setArchivo] = useState("");
    const [filas, setFilas] = useState([]);
    const [asignaciones, setAsignaciones] = useState({}); // por fila.clave
    const [cargando, setCargando] = useState(false);
    const [errorLote, setErrorLote] = useState("");
    const [filaBuscando, setFilaBuscando] = useState(null);
    const [enResumen, setEnResumen] = useState(false);
    const cargaActual = useRef(0);

    const claves = [...new Set(filas.map((fila) => fila.clave))];
    const pendientes = claves.filter((clave) => !asignaciones[clave]?.seleccion).length;
    const deOtraSede = claves.filter((clave) => esDeOtraSede(asignaciones[clave]?.seleccion)).length;
    const completo = claves.length > 0 && pendientes === 0;
    const puedeGuardar = completo && deOtraSede === 0; // las de otra sede se tienen que quitar antes

    // Un mismo N° de orden con distinto paciente o documento: el backend rechaza las órdenes repetidas
    const clavesPorOrden = new Map();
    filas.forEach(({ orden, clave }) => {
        if (orden) clavesPorOrden.set(orden, (clavesPorOrden.get(orden) ?? new Set()).add(clave));
    });
    const repetidas = [...clavesPorOrden].filter(([, distintas]) => distintas.size > 1).map(([orden]) => orden);

    // Filas juntas por guía, en el orden en que cada guía aparece en el Excel
    const guias = new Map();
    filas.forEach((fila) => {
        if (!guias.has(fila.guia)) guias.set(fila.guia, []);
        guias.get(fila.guia).push(fila);
    });

    const asignar = (clave, asignacion) => setAsignaciones((previas) => ({ ...previas, [clave]: asignacion }));

    // Consulta todos los documentos de una vez y asigna solo a las filas que aún no tienen nada
    const asignarAutomaticamente = async (filasNuevas, id) => {
        const documentos = [...new Set(filasNuevas.map((fila) => fila.documentoLimpio).filter(Boolean))];
        setErrorLote("");
        if (!documentos.length) return;

        setCargando(true);
        try {
            const resultado = await obtenerNordenPorDocumentos(documentos, token);
            if (id !== cargaActual.current) return; // ya se cargó otro Excel
            setAsignaciones((previas) => {
                const nuevas = { ...previas };
                filasNuevas.forEach((fila) => {
                    if (nuevas[fila.clave]) return; // no pisa lo que ya eligió o borró el usuario
                    // Primero las de Piérola y luego del mayor al menor: se selecciona la primera (el usuario puede cambiarla).
                    // Si solo hay de otras sedes también se vincula, pero la fila sale tachada.
                    const opciones = resultado
                        .filter((item) => item.norden && String(item.dni) === fila.documentoLimpio)
                        .sort((a, b) => esDeOtraSede(a) - esDeOtraSede(b) || b.norden - a.norden);
                    if (!opciones.length) return;
                    nuevas[fila.clave] = { seleccion: opciones[0], auto: true, opciones };
                });
                return nuevas;
            });
        } catch (error) {
            if (id === cargaActual.current) setErrorLote(error.message);
        } finally {
            if (id === cargaActual.current) setCargando(false);
        }
    };

    const subirExcel = async (event) => {
        const seleccionado = event.target.files?.[0];
        event.target.value = ""; // permite volver a subir el mismo archivo
        if (!seleccionado) return;

        let filasNuevas;
        try {
            filasNuevas = await leerExcelSynlab(seleccionado);
        } catch (error) {
            Swal.fire("Error", error.message || "No se pudo leer el Excel.", "error");
            return;
        }

        const id = ++cargaActual.current;
        setArchivo(seleccionado.name);
        setFilas(filasNuevas);
        setAsignaciones({});
        setEnResumen(false);
        setCargando(false);
        asignarAutomaticamente(filasNuevas, id);
    };

    // Quita la orden completa (todos sus análisis); el Excel no se modifica
    const quitarOrden = async (fila) => {
        const { isConfirmed } = await Swal.fire({
            title: `¿Quitar la orden ${fila.orden || "sin número"}?`,
            text: `${fila.paciente || "Sin nombre"} no se registrará con este Excel.`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Quitar",
            cancelButtonText: "Cancelar",
        });
        if (!isConfirmed) return;
        const restantes = filas.filter((otra) => otra.clave !== fila.clave);
        setFilas(restantes);
        if (!restantes.length) {
            cargaActual.current++;
            setArchivo("");
            setErrorLote("");
            setCargando(false);
        }
    };

    const guardar = async () => {
        const registro = construirRegistro({ filas, asignaciones, laboratorio, nombreArchivo: archivo, usuario });
        setGuardando(true);
        try {
            await registrarOrdenes(registro, token);
            cargaActual.current++;
            setFilas([]);
            setAsignaciones({});
            setArchivo("");
            setErrorLote("");
            setEnResumen(false);
            Swal.fire("Guardado", `Se registraron ${registro.ordenes.length} órdenes.`, "success");
        } catch (error) {
            Swal.fire("Error", error.message || "No se pudieron guardar las órdenes.", "error");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="mx-auto w-[95%]">
            <div className="mb-4 flex flex-wrap items-end gap-4">
                <label className="flex flex-col text-sm font-semibold">
                    Laboratorio
                    <select value={laboratorio} onChange={(e) => setLaboratorio(e.target.value)} className="mt-1 rounded border border-gray-300 px-3 py-2 font-normal">
                        {LABORATORIOS.map((opcion) => (
                            <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                        ))}
                    </select>
                </label>

                {!enResumen && (
                    <label className={`${BOTON} cursor-pointer bg-primario text-white focus-within:ring-2`}>
                        Subir Excel
                        <input type="file" accept=".xlsx,.xls" onChange={subirExcel} className="sr-only" />
                    </label>
                )}
                {archivo && <span className="py-2 text-sm text-gray-500">{archivo}</span>}
            </div>

            {errorLote && (
                <div className="mb-3 flex flex-wrap items-center gap-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <span>{errorLote} Puede reintentar o buscarlos manualmente.</span>
                    <button type="button" onClick={() => asignarAutomaticamente(filas, cargaActual.current)} className="font-bold underline">Reintentar</button>
                </div>
            )}

            {repetidas.length > 0 && (
                <div role="alert" className="mb-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    <strong>Órdenes repetidas en el Excel: {repetidas.join(", ")}.</strong>{" "}
                    Aparecen con pacientes o documentos distintos. Quite las que sobren: si una se rechaza, no se guarda ninguna.
                </div>
            )}

            {deOtraSede > 0 && (
                <div role="alert" className="mb-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <strong>{deOtraSede === 1 ? "1 orden no es" : `${deOtraSede} órdenes no son`} de la sede de Piérola.</strong>{" "}
                    {deOtraSede === 1 ? "Aparece tachada y se tiene que eliminar para continuar." : "Aparecen tachadas y se tienen que eliminar para continuar."}
                </div>
            )}

            {filas.length > 0 && (
                <>
                    <p className="mb-2 text-sm" aria-live="polite">
                        {filas.length} filas ·{" "}
                        {completo
                            ? <span className="font-semibold text-green-700">Todas las órdenes tienen norden</span>
                            : <span className="font-semibold text-red-600">{pendientes} sin norden</span>}
                    </p>

                    <div className="flex flex-col gap-5">
                        {[...guias].map(([guia, filasGuia]) => (
                            <TarjetaGuia
                                key={guia}
                                guia={guia}
                                filas={filasGuia}
                                onQuitar={enResumen ? undefined : quitarOrden}
                                coincideDni={(fila) => mismoDni(asignaciones[fila.clave]?.seleccion?.dni, fila.documentoLimpio)}
                                esOtraSede={(fila) => esDeOtraSede(asignaciones[fila.clave]?.seleccion)}
                                sinNorden={new Set(filasGuia.filter((fila) => !asignaciones[fila.clave]?.seleccion).map((fila) => fila.clave)).size}
                                renderNorden={(fila) => (
                                    <CeldaNorden
                                        asignacion={asignaciones[fila.clave]}
                                        documentoFila={fila.documentoLimpio}
                                        cargando={cargando && Boolean(fila.documentoLimpio)}
                                        soloLectura={enResumen}
                                        onElegir={(seleccion) => asignar(fila.clave, { ...asignaciones[fila.clave], seleccion })}
                                        onBorrar={() => asignar(fila.clave, { seleccion: null, auto: false, opciones: [] })}
                                        onBuscar={() => setFilaBuscando(fila)}
                                    />
                                )}
                            />
                        ))}
                    </div>

                    <div className="mt-4 flex justify-end gap-3">
                        {enResumen ? (
                            <>
                                <span className="py-2 text-sm text-gray-500">Revise las órdenes antes de guardar.</span>
                                <button type="button" disabled={guardando} onClick={() => setEnResumen(false)} className={`${BOTON} bg-gray-200 text-gray-700`}>Volver a editar</button>
                                <button type="button" disabled={guardando || !puedeGuardar} onClick={guardar} className={`${BOTON} bg-emerald-600 text-white`}>
                                    {guardando ? "Guardando..." : "Guardar"}
                                </button>
                            </>
                        ) : (
                            <button type="button" disabled={!puedeGuardar} onClick={() => setEnResumen(true)} className={`${BOTON} bg-primario text-white`}>
                                Continuar
                            </button>
                        )}
                    </div>
                </>
            )}

            {filaBuscando && (
                <ModalBuscarNorden
                    fila={filaBuscando}
                    token={token}
                    onClose={() => setFilaBuscando(null)}
                    onSeleccionar={(seleccion) => {
                        asignar(filaBuscando.clave, { seleccion, auto: false, opciones: [] });
                        setFilaBuscando(null);
                    }}
                />
            )}
        </div>
    );
}
