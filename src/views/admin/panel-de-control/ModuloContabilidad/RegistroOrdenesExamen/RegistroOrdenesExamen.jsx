import { useRef, useState } from "react";
import Swal from "sweetalert2";
import { useAuthStore } from "../../../../../store/auth";
import { leerGuiaPdf } from "./leerGuiaPdf";
import { LABORATORIOS, obtenerNordenPorDocumentos, registrarOrdenes, subirPdfGuia } from "../controllerContabilidad";
import { mismoDni } from "../CheckDni";
import { procesarEnParalelo } from "../guias";
import ModalSubirGuias from "../ValidacionOrdenes/ModalSubirGuias";
import { construirRegistro } from "./construirRegistro";
import CeldaNorden from "./CeldaNorden";
import TarjetaGuia from "./TarjetaGuia";
import ModalBuscarNorden from "./ModalBuscarNorden";
import { esDeOtraSede } from "./sedes";

const BOTON = "rounded px-4 py-2 font-semibold shadow disabled:cursor-not-allowed disabled:opacity-50";
const NINGUNA = new Set();

const resumirNombres = ([primero, ...otros]) => (otros.length ? `${primero} y ${otros.length} más` : primero);

export default function RegistroOrdenesExamen() {
    const token = useAuthStore((state) => state.token);
    const usuario = useAuthStore((state) => state.userlogued?.sub ?? "");
    const [guardando, setGuardando] = useState(false);
    const [laboratorio, setLaboratorio] = useState(LABORATORIOS[0].value);
    const [archivos, setArchivos] = useState({}); // PDF de cada guía: { archivo, verificada }
    const [rechazados, setRechazados] = useState([]); // PDF que no se pudieron leer: { nombre, error }
    const [leyendo, setLeyendo] = useState(false);
    const [avanceSubida, setAvanceSubida] = useState(null); // { subidos, total } mientras se suben los PDF
    const [fallidos, setFallidos] = useState([]); // PDF que no se subieron tras guardar: { archivo, error }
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
    const puedeGuardar = completo && deOtraSede === 0; // antes se tienen que quitar las guías con órdenes de otra sede

    // Un mismo N° de orden con distinta guía, paciente o documento: el backend rechaza las órdenes repetidas
    const clavesPorOrden = new Map();
    filas.forEach(({ orden, clave }) => {
        if (orden) clavesPorOrden.set(orden, (clavesPorOrden.get(orden) ?? new Set()).add(clave));
    });
    const repetidas = [...clavesPorOrden].filter(([, distintas]) => distintas.size > 1).map(([orden]) => orden);

    // Filas juntas por guía, en el orden en que se cargaron los PDF
    const guias = new Map();
    filas.forEach((fila) => {
        if (!guias.has(fila.guia)) guias.set(fila.guia, []);
        guias.get(fila.guia).push(fila);
    });

    const sinVerificar = [...guias.keys()].filter((guia) => archivos[guia] && !archivos[guia].verificada);

    const limpiar = () => {
        cargaActual.current++;
        setFilas([]);
        setAsignaciones({});
        setArchivos({});
        setRechazados([]);
        setErrorLote("");
        setCargando(false);
        setEnResumen(false);
    };

    const asignar = (clave, asignacion) => setAsignaciones((previas) => ({ ...previas, [clave]: asignacion }));

    // Consulta todos los documentos de una vez y asigna solo a las filas que aún no tienen nada
    const asignarAutomaticamente = async (filasNuevas, id) => {
        const documentos = [...new Set(filasNuevas.map((fila) => fila.documentoLimpio).filter(Boolean))];
        setErrorLote("");
        if (!documentos.length) return;

        setCargando(true);
        try {
            const resultado = await obtenerNordenPorDocumentos(documentos, token);
            if (id !== cargaActual.current) return; // se limpió la lista mientras tanto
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

    // Agrega los PDF a los ya cargados. Uno que no se puede leer se informa y no detiene a los demás.
    const agregarPdfs = async (event) => {
        const seleccionados = [...event.target.files];
        event.target.value = ""; // permite volver a elegir el mismo archivo
        if (!seleccionados.length) return;

        const cargadas = new Set(guias.keys());
        const filasNuevas = [];
        const archivosNuevos = {};
        const errores = [];
        setLeyendo(true);
        for (const archivo of seleccionados) {
            try {
                const { guia, filas: filasGuia, verificada } = await leerGuiaPdf(archivo);
                if (cargadas.has(guia)) throw new Error(`La guía ${guia} ya está en la lista.`);
                cargadas.add(guia);
                filasNuevas.push(...filasGuia);
                archivosNuevos[guia] = { archivo, verificada };
            } catch (error) {
                errores.push({ nombre: archivo.name, error: error.message || "No se pudo leer el PDF." });
            }
        }
        setLeyendo(false);
        setRechazados(errores);
        if (!filasNuevas.length) return;

        const todas = [...filas, ...filasNuevas];
        setFilas(todas);
        setArchivos((previos) => ({ ...previos, ...archivosNuevos }));
        asignarAutomaticamente(todas, cargaActual.current);
    };

    // Quita la guía con todas sus órdenes: ni se registran ni se sube su PDF
    const quitarGuia = async (guia) => {
        const cantidad = new Set(guias.get(guia).map((fila) => fila.clave)).size;
        const { isConfirmed } = await Swal.fire({
            title: `¿Eliminar la guía ${guia}?`,
            text: `${cantidad === 1 ? "Su orden no se registrará" : `Sus ${cantidad} órdenes no se registrarán`} ni se subirá su PDF.`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Eliminar",
            cancelButtonText: "Cancelar",
        });
        if (!isConfirmed) return;
        const restantes = filas.filter((fila) => fila.guia !== guia);
        if (restantes.length) setFilas(restantes);
        else limpiar();
    };

    // Sube el PDF de cada guía recién registrada y devuelve los que fallaron
    const subirPdfs = async (porSubir) => {
        const errores = [];
        let subidos = 0;
        setAvanceSubida({ subidos, total: porSubir.length });
        await procesarEnParalelo(porSubir, async ({ guia, archivo }) => {
            try {
                await subirPdfGuia({ laboratorio, guia, archivo }, token);
                setAvanceSubida({ subidos: ++subidos, total: porSubir.length });
            } catch (error) {
                errores.push({ archivo, error: error.message });
            }
        });
        setAvanceSubida(null);
        return errores;
    };

    const guardar = async () => {
        const porSubir = [...guias.keys()].map((guia) => ({ guia, archivo: archivos[guia].archivo }));
        const nombreArchivo = resumirNombres(porSubir.map(({ archivo }) => archivo.name));
        const registro = construirRegistro({ filas, asignaciones, laboratorio, nombreArchivo, usuario });
        setGuardando(true);
        try {
            await registrarOrdenes(registro, token);
            // Las órdenes ya están guardadas: si falla un PDF, solo se reintenta ese PDF
            const errores = await subirPdfs(porSubir);
            limpiar();
            const registradas = `Se registraron ${registro.ordenes.length} órdenes`;
            if (errores.length) {
                await Swal.fire("Órdenes guardadas", `${registradas}, pero no se subieron ${errores.length} de ${porSubir.length} PDF. Puede reintentarlo a continuación.`, "warning");
                setFallidos(errores);
            } else {
                Swal.fire("Guardado", `${registradas} y se subieron ${porSubir.length} PDF.`, "success");
            }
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
                    <select value={laboratorio} disabled={guardando} onChange={(e) => setLaboratorio(e.target.value)} className="mt-1 rounded border border-gray-300 px-3 py-2 font-normal">
                        {LABORATORIOS.map((opcion) => (
                            <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                        ))}
                    </select>
                </label>

                {!enResumen && (
                    <label className={`${BOTON} bg-primario text-white focus-within:ring-2 ${leyendo || cargando ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
                        {leyendo ? "Leyendo..." : filas.length ? "Agregar PDF" : "Subir PDF"}
                        <input type="file" accept=".pdf,application/pdf" multiple disabled={leyendo || cargando} onChange={agregarPdfs} className="sr-only" />
                    </label>
                )}
                {!enResumen && filas.length > 0 && (
                    <button type="button" disabled={leyendo} onClick={limpiar} className={`${BOTON} bg-gray-200 text-gray-700`}>Limpiar</button>
                )}
                {filas.length > 0 && <span className="py-2 text-sm text-gray-500">{guias.size} PDF</span>}
            </div>

            {rechazados.length > 0 && (
                <div role="alert" className="mb-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <strong>{rechazados.length === 1 ? "1 PDF no se cargó:" : `${rechazados.length} PDF no se cargaron:`}</strong>
                    <ul className="mb-0 mt-1 list-disc pl-5">
                        {rechazados.map(({ nombre, error }, i) => <li key={i}><strong>{nombre}</strong>: {error}</li>)}
                    </ul>
                </div>
            )}

            {sinVerificar.length > 0 && (
                <div role="alert" className="mb-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    <strong>No se pudo leer el código de barras de: {sinVerificar.join(", ")}.</strong>{" "}
                    Verifique que el nombre del archivo corresponda a la guía.
                </div>
            )}

            {errorLote && (
                <div className="mb-3 flex flex-wrap items-center gap-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <span>{errorLote} Puede reintentar o buscarlos manualmente.</span>
                    <button type="button" onClick={() => asignarAutomaticamente(filas, cargaActual.current)} className="font-bold underline">Reintentar</button>
                </div>
            )}

            {repetidas.length > 0 && (
                <div role="alert" className="mb-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    <strong>Órdenes repetidas en los PDF: {repetidas.join(", ")}.</strong>{" "}
                    Aparecen en más de una guía, o con pacientes o documentos distintos. Elimine las guías que sobren: si una se rechaza, no se guarda ninguna.
                </div>
            )}

            {deOtraSede > 0 && (
                <div role="alert" className="mb-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <strong>{deOtraSede === 1 ? "1 orden no es" : `${deOtraSede} órdenes no son`} de la sede de Piérola.</strong>{" "}
                    {deOtraSede === 1 ? "Aparece tachada: elimine su guía para continuar." : "Aparecen tachadas: elimine sus guías para continuar."}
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
                                onQuitar={enResumen || leyendo ? undefined : () => quitarGuia(guia)}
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
                                    {avanceSubida ? `Subiendo PDF ${avanceSubida.subidos}/${avanceSubida.total}...` : guardando ? "Guardando..." : "Guardar"}
                                </button>
                            </>
                        ) : (
                            <button type="button" disabled={!puedeGuardar || leyendo} onClick={() => setEnResumen(true)} className={`${BOTON} bg-primario text-white`}>
                                Continuar
                            </button>
                        )}
                    </div>
                </>
            )}

            {fallidos.length > 0 && (
                <ModalSubirGuias laboratorio={laboratorio} token={token} guiasBloqueadas={NINGUNA} iniciales={fallidos} onClose={() => setFallidos([])} />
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
