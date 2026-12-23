import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faSliders, faSpinner } from "@fortawesome/free-solid-svg-icons";
import ArbolVentanas from "./ArbolVentanas";
import CatalogoAcciones from "./CatalogoAcciones";
import ModalNuevaVentana from "./ModalNuevaVentana";
import PanelVentana from "./PanelVentana";
import { avisarError, avisarExito, confirmar } from "./avisos";
import { useGestionOpciones } from "./useGestionOpciones";

const VISTAS = [
    { id: "ventanas", label: "Ventanas" },
    { id: "catalogo", label: "Catálogo de acciones" },
];

export default function GestionOpciones() {
    const gestion = useGestionOpciones();
    const [vista, setVista] = useState("ventanas");
    const [seleccionadaId, setSeleccionadaId] = useState(null);
    const [altaEn, setAltaEn] = useState(null); // { idPadre } mientras el modal está abierto
    const [hayCambios, setHayCambios] = useState(false);
    const panelRef = useRef(null);

    const seleccionada = gestion.ventanas.find((v) => v.id === seleccionadaId) ?? null;

    const puedeSalir = async () =>
        !hayCambios ||
        confirmar({
            titulo: "Hay cambios sin guardar",
            texto: `Se perderá lo que editaste en "${seleccionada?.nombre}".`,
            boton: "Descartar cambios",
            peligro: true,
        });

    const seleccionar = async (ventana) => {
        if (ventana.id === seleccionadaId) return setVista("ventanas");
        if (!(await puedeSalir())) return;
        setVista("ventanas");
        setSeleccionadaId(ventana.id);
        // En pantallas angostas el panel queda debajo del árbol
        if (window.innerWidth < 1024) requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth" }));
    };

    const cambiarVista = async (id) => {
        if (id !== vista && (await puedeSalir())) setVista(id);
    };

    const abrirAlta = async (idPadre) => {
        if (await puedeSalir()) setAltaEn({ idPadre });
    };

    const crear = async (datos) => {
        const creada = await gestion.agregarVentana(datos);
        setAltaEn(null);
        setVista("ventanas");
        if (creada) setSeleccionadaId(creada.id);
        avisarExito("Ventana creada");
    };

    const mover = async (ventana, padre) => {
        if (!(await puedeSalir())) return;
        const acepta = await confirmar({
            titulo: `¿Mover "${ventana.nombre}"?`,
            texto: padre ? `Quedará dentro de "${padre.nombre}", junto con sus subventanas.` : "Quedará en la raíz, junto con sus subventanas.",
            boton: "Mover",
        });
        if (!acepta) return;
        try {
            await gestion.guardarVentana(ventana, {
                nombre: ventana.nombre,
                rutaVista: ventana.rutaVista,
                descripcion: ventana.descripcion,
                estado: ventana.estado,
                idPadre: padre?.id ?? null,
            });
            avisarExito("Ventana movida");
        } catch (e) {
            avisarError("No se completó el cambio", e.message);
        }
    };

    let contenido;
    if (gestion.cargando) {
        contenido = (
            <div className="flex h-[420px] items-center justify-center gap-[10px] text-[14px] text-slate-500">
                <FontAwesomeIcon icon={faSpinner} spin /> Cargando ventanas y acciones…
            </div>
        );
    } else if (gestion.error) {
        contenido = (
            <div className="flex h-[420px] flex-col items-center justify-center text-[13px] text-slate-600">
                <p className="text-[15px] font-semibold text-red-700">No se pudieron cargar las ventanas</p>
                <p className="mt-[4px]">{gestion.error}</p>
                <button type="button" onClick={gestion.recargar} className="mt-[14px] rounded-lg bg-primario px-[16px] py-[8px] font-medium text-white">Reintentar</button>
            </div>
        );
    } else if (vista === "catalogo") {
        contenido = <CatalogoAcciones gestion={gestion} onIrAVentana={seleccionar} />;
    } else {
        contenido = (
            <div className="grid lg:grid-cols-[380px_minmax(0,1fr)]">
                <div className="border-b border-slate-200 lg:border-b-0 lg:border-r">
                    <ArbolVentanas
                        ventanas={gestion.ventanas}
                        accionesPorVentana={gestion.accionesPorVentana}
                        seleccionada={seleccionada}
                        onSeleccionar={seleccionar}
                        onMover={mover}
                    />
                </div>
                <div ref={panelRef} className="min-w-0">
                    {seleccionada ? (
                        <PanelVentana
                            key={seleccionada.id}
                            ventana={seleccionada}
                            gestion={gestion}
                            onSeleccionar={seleccionar}
                            onNuevaHija={(v) => abrirAlta(v.id)}
                            onEliminada={(v) => setSeleccionadaId(v.idPadre ?? null)}
                            onCambiosPendientes={setHayCambios}
                        />
                    ) : (
                        <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-[24px] text-center">
                            <p className="text-[16px] font-semibold text-primario">Elige una ventana</p>
                            <p className="mt-[6px] max-w-[380px] text-[13px] text-slate-500">
                                Verás sus acciones, los roles que pueden usarlas y sus datos. Para cambiarla de lugar, arrástrala dentro del árbol.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto my-[40px] w-full max-w-[1400px] px-[16px]">
            <div className="overflow-hidden rounded-xl bg-white shadow-xl">
                <header className="bg-primario px-[24px] pt-[20px]">
                    <div className="flex flex-wrap items-center justify-between gap-[14px]">
                        <div className="flex items-center gap-[14px]">
                            <FontAwesomeIcon icon={faSliders} className="h-[22px] text-[#fc6b03]" />
                            <div>
                                <h1 className="text-[20px] font-semibold leading-tight text-white">Gestión de Opciones del Sistema</h1>
                                <p className="mt-[3px] text-[13px] text-slate-300">Ventanas del sistema, sus acciones y los roles que pueden usarlas.</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => abrirAlta(null)}
                            disabled={gestion.cargando || Boolean(gestion.error)}
                            className="rounded-lg border border-white/30 px-[14px] py-[8px] text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-40"
                        >
                            <FontAwesomeIcon icon={faPlus} className="mr-[7px] h-[12px]" />
                            Nueva ventana
                        </button>
                    </div>
                    <div className="mt-[18px] flex gap-[24px]" role="tablist">
                        {VISTAS.map((v) => (
                            <button
                                key={v.id}
                                type="button"
                                role="tab"
                                aria-selected={vista === v.id}
                                onClick={() => cambiarVista(v.id)}
                                className={`border-b-[3px] pb-[10px] text-[14px] font-medium ${
                                    vista === v.id ? "border-[#fc6b03] text-white" : "border-transparent text-slate-300 hover:text-white"
                                }`}
                            >
                                {v.label}
                            </button>
                        ))}
                    </div>
                </header>
                {contenido}
            </div>

            {altaEn && (
                <ModalNuevaVentana
                    idPadreInicial={altaEn.idPadre}
                    ventanas={gestion.ventanas}
                    onCrear={crear}
                    onCerrar={() => setAltaEn(null)}
                />
            )}
        </div>
    );
}
