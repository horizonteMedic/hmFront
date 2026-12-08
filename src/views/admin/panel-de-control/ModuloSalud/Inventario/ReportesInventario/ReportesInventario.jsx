import { useState } from "react";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileExcel } from "@fortawesome/free-solid-svg-icons";
import { useAuthStore } from "../../../../../../store/auth";
import { LoadingDefault } from "../../../../../utils/functionUtils";
import { descargarLibro } from "../../utils/descargarLibro";
import { mensajeDeError } from "../../utils/apiSalud";
import { generarReporteDetalleEntrega, generarReporteMedicamentos } from "./controllerReportesInventario";

// Reportes de la campaña activa (cada campaña tiene sus medicamentos, su stock y sus entregas).
export default function ReportesInventario({ campania }) {
    const token = useAuthStore((state) => state.token);
    const [generando, setGenerando] = useState(null);
    const [fechas, setFechas] = useState({ fechaDesde: "", fechaHasta: "" });

    const reportes = [
        {
            id: "medicamentos",
            titulo: "Exportar Medicamentos",
            descripcion: `Excel con los medicamentos de la campaña «${campania.nombre}»: presentación, uso, unidades, stock actual y precio unitario.`,
            generar: generarReporteMedicamentos,
            sinDatos: "Esta campaña no tiene medicamentos para exportar",
        },
        {
            id: "detalleEntrega",
            titulo: "Reporte Detalle Entrega",
            descripcion: `Excel con los medicamentos entregados a cada paciente de la campaña «${campania.nombre}», por especialidad: unidades, costo unitario y totales con IGV.`,
            generar: generarReporteDetalleEntrega,
            conFechas: true,
            sinDatos: "No hay entregas de medicamentos registradas para esta campaña en ese rango de fechas",
        },
    ];

    const handleExportar = async (reporte) => {
        if (reporte.conFechas && fechas.fechaDesde && fechas.fechaHasta && fechas.fechaDesde > fechas.fechaHasta) {
            return Swal.fire("Fechas inválidas", "La fecha «Desde» no puede ser posterior a la fecha «Hasta»", "warning");
        }
        setGenerando(reporte.id);
        LoadingDefault("Generando Excel...");
        try {
            const resultado = await reporte.generar({ token, campania, ...(reporte.conFechas ? fechas : {}) });
            if (!resultado) return Swal.fire("Sin datos", reporte.sinDatos, "info");

            await descargarLibro(resultado.libro, resultado.nombreArchivo);
            Swal.close();
        } catch (error) {
            console.error(error);
            Swal.fire("Error", mensajeDeError(error, "No se pudo generar el reporte"), "error");
        } finally {
            setGenerando(null);
        }
    };

    return (
        <div className="flex min-h-[300px] flex-wrap items-stretch justify-center gap-6 px-4 py-8">
            {reportes.map((reporte) => (
                <div
                    key={reporte.id}
                    className="flex w-full max-w-sm flex-col items-center justify-between gap-4 rounded-2xl border border-gray-200 p-6 text-center shadow-sm"
                >
                    <p className="text-sm text-gray-600">{reporte.descripcion}</p>
                    {reporte.conFechas && (
                        <div className="flex w-full flex-col gap-2 text-left">
                            <span className="text-xs text-gray-500">Rango de fechas (opcional: vacío = toda la campaña)</span>
                            <div className="flex gap-3">
                                {[
                                    ["fechaDesde", "Desde"],
                                    ["fechaHasta", "Hasta"],
                                ].map(([campo, etiqueta]) => (
                                    <label key={campo} className="flex flex-1 flex-col gap-1 text-xs font-semibold text-gray-700">
                                        {etiqueta}
                                        <input
                                            type="date"
                                            value={fechas[campo]}
                                            onChange={(e) => setFechas((f) => ({ ...f, [campo]: e.target.value }))}
                                            className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm font-normal"
                                        />
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => handleExportar(reporte)}
                        disabled={generando !== null}
                        className="flex items-center gap-3 rounded-2xl bg-green-600 px-8 py-4 text-lg font-bold text-white shadow-lg transition-colors hover:bg-green-700 active:bg-green-800 disabled:opacity-60"
                    >
                        <FontAwesomeIcon icon={faFileExcel} className="text-2xl" />
                        {generando === reporte.id ? "Generando..." : reporte.titulo}
                    </button>
                </div>
            ))}
        </div>
    );
}
