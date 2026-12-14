import { crearLibro } from "../../utils/excelReporte.js";

/*
 * Respuesta esperada del backend
 * (GET /api/reportes/medicamentos-paciente?codigoCampania=X[&fechaDesde=AAAA-MM-DD][&fechaHasta=AAAA-MM-DD]):
 * [
 *   {
 *     "numero": 1,
 *     "apellidosNombres": "SANDOVAL MORALES TEODORA",
 *     "dni": "19673898",
 *     "fecha": "2026-11-15",
 *     "especialidades": [
 *       {
 *         "especialidad": "MEDICINA INTERNA",
 *         "medicamentos": [
 *           {
 *             "medicamento": "IDOX (CELECOXIB) 200 MG - CAPSULA",
 *             "unidades": 10,              // UNIDAD ENTREGADA
 *             "unidadesValorizadas": 10,   // UNIDAD VALORIZADA (con ella se calcula el TOTAL)
 *             "tto": "1 CADA 12 H X 5 DÍAS",
 *             "costoUnitario": 4
 *           }
 *         ]
 *       }
 *     ]
 *   }
 * ]
 * También se acepta { "pacientes": [...] }.
 */

// Igual que la hoja de ejemplo: G..I son UNIDAD ENTREGADA, UNIDAD VALORIZADA y TTO; J el costo unitario;
// K el total de la línea (UNIDAD VALORIZADA × COSTO UNITARIO) y L el subtotal de la especialidad.
const COL = { valorizada: 8, costo: 10, totalLinea: 11, totalEspecialidad: 12 };
const L = (col) => String.fromCharCode(64 + col);

const COLUMNAS = [
    { label: "N°", ancho: 5 },
    { label: "APELLIDOS Y NOMBRES", ancho: 35.5 },
    { label: "DNI", ancho: 10 },
    { label: "FECHA", ancho: 10.75 },
    { label: "ESPECIALIDAD", ancho: 14.5 },
    { label: "MEDICAMENTOS", ancho: 57 },
    { label: "UNIDAD ENTREGADA", ancho: 11 },
    { label: "UNIDAD VALORIZADA", ancho: 10, resaltado: true },
    { label: "TTO", ancho: 14, resaltado: true },
    { label: "COSTO UNITARIO", ancho: 10 },
    { label: "TOTAL", ancho: 11 },
    { label: "TOTAL", ancho: 11 },
];

const NEGRO = { argb: "FF000000" };
const BORDE = { style: "thin", color: NEGRO };
const BORDE_COMPLETO = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE };
const relleno = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

const FUENTE_ENCABEZADO = { name: "Calibri Light", bold: true, size: 7, color: { argb: "FFFFFFFF" } };
const FUENTE_ENCABEZADO_RESALTADO = { ...FUENTE_ENCABEZADO, color: { argb: "FFC00000" } };
const FUENTE_TOTALES = { name: "Calibri Light", bold: true, size: 7, color: NEGRO };
const FUENTE_DATOS = { name: "Times New Roman", size: 8, color: NEGRO };
const AZUL = "FF002060";
const VERDE_CLARO = "FFA9D08E";
const AMARILLO = "FFFFFF00";
const FORMATO_SOLES = '"S/"#,##0.00';
const FORMATO_SOLES_PUNTO = '"S/." #,##0.00';

const CARACTERES_POR_LINEA_MEDICAMENTO = 66; // columna F de ancho 57 con Times New Roman 8
const CARACTERES_POR_LINEA_TTO = 16;
const ALTO_LINEA = 11.25;

// "2026-11-15" -> Date en UTC (Excel la muestra como 15/11/2026 sin desfases por zona horaria)
const aFecha = (fecha) => {
    const [anio, mes, dia] = String(fecha ?? "").slice(0, 10).split("-").map(Number);
    return anio && mes && dia ? new Date(Date.UTC(anio, mes - 1, dia)) : fecha ?? "";
};

const comoNumero = (valor) => {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
};

// Número o celda vacía si el backend no lo envió
const numeroOVacio = (valor) => (valor == null || valor === "" ? null : comoNumero(valor));

const totalLinea = (med) => comoNumero(med.unidadesValorizadas) * comoNumero(med.costoUnitario);

const normalizarRespuesta = (res) => (Array.isArray(res) ? res : Array.isArray(res?.pacientes) ? res.pacientes : []);

// Pacientes con al menos un medicamento (las especialidades vacías no ocupan filas)
const pacientesConEntregas = (pacientes) =>
    pacientes
        .map((p) => ({
            ...p,
            especialidades: (p.especialidades ?? []).filter((e) => (e.medicamentos ?? []).length),
        }))
        .filter((p) => p.especialidades.length);

const combinar = (hoja, desde, hasta, col) => {
    if (hasta > desde) hoja.mergeCells(desde, col, hasta, col);
};

const lineasDe = (texto, porLinea) => Math.max(1, Math.ceil(String(texto ?? "").length / porLinea));

// Hoja "REPORTE DE MEDICAMENTOS": una fila por medicamento entregado. N°, nombres, DNI y fecha se combinan
// por paciente; la especialidad y el TOTAL de la derecha (subtotal de la especialidad) por especialidad.
// Al final SUB TOTAL (sin IGV), IGV (18%) y TOTAL general, todo con fórmulas.
export const construirLibroDetalleEntrega = (respuesta) => {
    const pacientes = pacientesConEntregas(normalizarRespuesta(respuesta));
    if (!pacientes.length) return null;

    const libro = crearLibro();
    const hoja = libro.addWorksheet("REPORTE DE MEDICAMENTOS", {
        views: [{ state: "frozen", ySplit: 2, zoomScale: 110 }],
    });
    hoja.columns = COLUMNAS.map((c) => ({ width: c.ancho }));
    const ncols = COLUMNAS.length;

    const titulo = hoja.addRow(["REPORTE DE  MEDICAMENTOS"]);
    hoja.mergeCells(1, 1, 1, ncols);
    const encabezado = hoja.addRow(COLUMNAS.map((c) => c.label));
    encabezado.height = 28.5;
    [titulo, encabezado].forEach((fila) =>
        fila.eachCell({ includeEmpty: true }, (celda, c) => {
            const resaltado = fila === encabezado && COLUMNAS[c - 1].resaltado;
            celda.font = resaltado ? FUENTE_ENCABEZADO_RESALTADO : FUENTE_ENCABEZADO;
            celda.fill = relleno(resaltado ? VERDE_CLARO : AZUL);
            celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
            celda.border = BORDE_COMPLETO;
        })
    );

    const primeraFilaDatos = hoja.rowCount + 1;

    pacientes.forEach((paciente) => {
        const inicioPaciente = hoja.rowCount + 1;

        paciente.especialidades.forEach((especialidad) => {
            const inicioEspecialidad = hoja.rowCount + 1;

            especialidad.medicamentos.forEach((med) => {
                const fila = hoja.addRow([
                    paciente.numero ?? "",
                    paciente.apellidosNombres ?? "",
                    paciente.dni ?? "",
                    aFecha(paciente.fecha),
                    especialidad.especialidad ?? "",
                    med.medicamento ?? "",
                    numeroOVacio(med.unidades),
                    numeroOVacio(med.unidadesValorizadas),
                    med.tto ?? "",
                    comoNumero(med.costoUnitario),
                ]);
                const r = fila.number;
                fila.getCell(COL.totalLinea).value = {
                    formula: `${L(COL.valorizada)}${r}*${L(COL.costo)}${r}`,
                    result: totalLinea(med),
                };
                const lineas = Math.max(
                    lineasDe(med.medicamento, CARACTERES_POR_LINEA_MEDICAMENTO),
                    lineasDe(med.tto, CARACTERES_POR_LINEA_TTO)
                );
                fila.height = Math.max(22.5, lineas * ALTO_LINEA + 4);
            });

            const finEspecialidad = hoja.rowCount;
            const K = L(COL.totalLinea);
            hoja.getCell(inicioEspecialidad, COL.totalEspecialidad).value = {
                formula: `SUM(${K}${inicioEspecialidad}:${K}${finEspecialidad})`,
                result: especialidad.medicamentos.reduce((s, m) => s + totalLinea(m), 0),
            };
            combinar(hoja, inicioEspecialidad, finEspecialidad, 5);
            combinar(hoja, inicioEspecialidad, finEspecialidad, COL.totalEspecialidad);
        });

        const finPaciente = hoja.rowCount;
        [1, 2, 3, 4].forEach((col) => combinar(hoja, inicioPaciente, finPaciente, col));
    });

    const ultimaFilaDatos = hoja.rowCount;

    for (let r = primeraFilaDatos; r <= ultimaFilaDatos; r++) {
        const fila = hoja.getRow(r);
        for (let c = 1; c <= ncols; c++) {
            const celda = fila.getCell(c);
            celda.font = FUENTE_DATOS;
            celda.border = BORDE_COMPLETO;
            celda.alignment = {
                horizontal: c === 2 || c === 6 ? "left" : "center",
                vertical: "middle",
                wrapText: c === 2 || c === 5 || c === 6 || c === 9,
            };
            if (c <= 9) celda.fill = relleno("FFFFFFFF");
        }
        fila.getCell(4).numFmt = "dd/mm/yyyy";
        fila.getCell(COL.costo).numFmt = FORMATO_SOLES_PUNTO;
        fila.getCell(COL.totalLinea).numFmt = FORMATO_SOLES;
        fila.getCell(COL.totalEspecialidad).numFmt = FORMATO_SOLES;
    }

    const totalGeneral = pacientes.reduce(
        (s, p) => s + p.especialidades.reduce((t, e) => t + e.medicamentos.reduce((u, m) => u + totalLinea(m), 0), 0),
        0
    );
    const T = L(COL.totalEspecialidad);
    const filaSubtotal = ultimaFilaDatos + 1;
    const filaIgv = ultimaFilaDatos + 2;
    const filaTotal = ultimaFilaDatos + 3;
    const totales = [
        [filaSubtotal, "SUB TOTAL", `${T}${filaTotal}/1.18`, totalGeneral / 1.18],
        [filaIgv, "IGV (18%)", `${T}${filaTotal}-${T}${filaSubtotal}`, totalGeneral - totalGeneral / 1.18],
        [filaTotal, "TOTAL", `SUM(${T}${primeraFilaDatos}:${T}${ultimaFilaDatos})`, totalGeneral],
    ];
    totales.forEach(([r, etiqueta, formula, result]) => {
        const etiquetaCelda = hoja.getCell(r, COL.totalLinea);
        const valorCelda = hoja.getCell(r, COL.totalEspecialidad);
        etiquetaCelda.value = etiqueta;
        valorCelda.value = { formula, result };
        valorCelda.numFmt = FORMATO_SOLES;
        [etiquetaCelda, valorCelda].forEach((celda) => {
            celda.font = FUENTE_TOTALES;
            celda.fill = relleno(AMARILLO);
            celda.border = BORDE_COMPLETO;
            celda.alignment = { horizontal: "center", vertical: "middle" };
        });
    });

    return libro;
};

// Caracteres que Windows no permite en nombres de archivo
const limpiarNombreArchivo = (texto) => String(texto ?? "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();

// Año de las entregas (el más reciente del reporte); si no hay fechas, el año actual
const anioDelReporte = (respuesta) => {
    const anios = normalizarRespuesta(respuesta)
        .map((p) => Number(String(p.fecha ?? "").slice(0, 4)))
        .filter((a) => a > 1900);
    return anios.length ? Math.max(...anios) : new Date().getFullYear();
};

// "REPORTE DE MEDICAMENTOS-2026-<NOMBRE DE LA CAMPAÑA>.xlsx"
export const nombreArchivoDetalleEntrega = (campania, respuesta) =>
    `REPORTE DE MEDICAMENTOS-${anioDelReporte(respuesta)}-${limpiarNombreArchivo(campania.nombre)}.xlsx`;
