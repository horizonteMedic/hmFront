import * as XLSX from "xlsx";
import { formatoFechaHora } from "../fechas";
import { etiquetaTipoPago } from "../pagos";
import { ESTADOS } from "./TarjetaValidacion";

const fecha = (iso) => (iso ? formatoFechaHora(iso) : "");

const COLUMNAS = [
    ["Guía", 16, (o) => o.guia],
    ["PDF", 6, (o) => (o.tienePdf ? "Sí" : "No")],
    ["N° Orden", 12, (o) => o.norden],
    ["DNI", 12, (o) => o.nordenDni],
    ["Orden", 14, (o) => o.orden],
    ["Paciente", 34, (o) => o.paciente],
    ["Documento", 18, (o) => o.documento],
    ["Análisis", 50, (o) => (o.analisis ?? []).map((a) => `${a.codigo} · ${a.analisis}`).join("; ")],
    ["Total", 10, (o) => o.total],
    ["Fecha registro", 18, (o) => fecha(o.fechaRegistro)],
    ["Usuario registro", 18, (o) => o.usuarioRegistro],
    ["Estado", 14, (o) => (ESTADOS[o.estado] ?? ESTADOS.PENDIENTE).label],
];

// Lo mismo que en pantalla: solo para quien puede aprobar guías
const COLUMNAS_APROBACION = [
    ["Fecha aprobación", 18, (o) => fecha(o.fechaAprobacion)],
    ["Usuario aprobación", 18, (o) => o.usuarioAprobacion],
    ["Monto pagado", 14, (o) => o.pago?.monto],
    ["Tipo de pago", 16, (o) => o.pago && etiquetaTipoPago(o.pago.tipoPago)],
    ["Comprobante", 20, (o) => o.pago?.numeroComprobante],
];

// Descarga un Excel con una fila por orden
export const exportarOrdenes = (ordenes, { fechaInicio, fechaFin, conAprobacion }) => {
    const columnas = conAprobacion ? [...COLUMNAS, ...COLUMNAS_APROBACION] : COLUMNAS;
    const hoja = XLSX.utils.aoa_to_sheet([
        columnas.map(([titulo]) => titulo),
        ...ordenes.map((orden) => columnas.map(([, , valor]) => valor(orden) ?? "")),
    ]);
    hoja["!cols"] = columnas.map(([, wch]) => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Órdenes");
    XLSX.writeFile(libro, `Ordenes_${fechaInicio}_a_${fechaFin}.xlsx`);
};
