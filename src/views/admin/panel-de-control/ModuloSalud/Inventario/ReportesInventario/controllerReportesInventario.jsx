import { agregarHojaTabla, crearLibro, nombreSeguro } from "../../utils/excelReporte";
import { getMedicamentos } from "../ProductosEnInventario/controllerProductosEnInventario";
import { getJson } from "../../utils/apiSalud";
import { construirLibroDetalleEntrega, nombreArchivoDetalleEntrega } from "./libroDetalleEntrega";

const URL_DETALLE_ENTREGA = "/api/reportes/medicamentos-paciente";

const columnas = [
    { key: "id", label: "ID", ancho: 8 },
    { key: "nombre", label: "Nombre", ancho: 42 },
    { key: "presentacion", label: "Presentación", ancho: 22 },
    { key: "uso", label: "Uso", ancho: 36 },
    { key: "unidades", label: "Unidades", ancho: 12 },
    { key: "stockActual", label: "Stock Actual", ancho: 14 },
    { key: "precioUnitario", label: "Precio Unitario (S/)", ancho: 18 },
    { key: "activo", label: "Activo", ancho: 10 },
];

// Excel con los medicamentos de la campaña y su stock. Devuelve null si la campaña no tiene ninguno.
export const generarReporteMedicamentos = async ({ token, campania }) => {
    const medicamentos = await getMedicamentos(campania.id, token);
    if (!medicamentos.length) return null;

    const fecha = new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
    const libro = crearLibro();
    agregarHojaTabla(libro, "Medicamentos", {
        titulo: `Reporte de Medicamentos | ${campania.nombre} | ${fecha}`,
        columnas,
        filas: medicamentos.map((medicamento) => ({ ...medicamento, activo: medicamento.activo ? "Sí" : "No" })),
        conTotal: true,
    });

    return { libro, nombreArchivo: `Medicamentos_${nombreSeguro(campania.codigo)}_${fecha.replace(/\//g, "-")}.xlsx` };
};

// Detalle de entrega: por paciente, cada especialidad con los medicamentos entregados, unidades y costo
// (formato en libroDetalleEntrega.js). Las fechas son opcionales: sin ellas trae toda la campaña.
// Devuelve null si no hay entregas.
export const generarReporteDetalleEntrega = async ({ token, campania, fechaDesde, fechaHasta }) => {
    const params = new URLSearchParams({ codigoCampania: campania.codigo });
    if (fechaDesde) params.set("fechaDesde", fechaDesde);
    if (fechaHasta) params.set("fechaHasta", fechaHasta);
    const respuesta = await getJson(
        `${URL_DETALLE_ENTREGA}?${params}`,
        token,
        "No se pudo consultar el detalle de entrega de medicamentos"
    );
    const libro = construirLibroDetalleEntrega(respuesta);
    if (!libro) return null;
    return { libro, nombreArchivo: nombreArchivoDetalleEntrega(campania, respuesta) };
};
