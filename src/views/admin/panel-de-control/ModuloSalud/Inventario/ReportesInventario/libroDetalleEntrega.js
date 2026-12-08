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
 *           { "medicamento": "IDOX (CELECOXIB) 200 MG - CAPSULA", "unidades": 10, "costoUnitario": 4 }
 *         ]
 *       }
 *     ]
 *   }
 * ]
 * También se acepta { "pacientes": [...] }.
 */

const COLUMNAS = [
    { label: "N°", ancho: 6 },
    { label: "APELLIDOS Y NOMBRES", ancho: 30 },
    { label: "DNI", ancho: 11 },
    { label: "FECHA", ancho: 11 },
    { label: "ESPECIALIDAD", ancho: 18 },
    { label: "MEDICAMENTOS", ancho: 45 },
    { label: "UNIDAD", ancho: 9 },
    { label: "COSTO UNITARIO", ancho: 13 },
    { label: "TOTAL", ancho: 12 },
    { label: "TOTAL", ancho: 13 },
];

const NEGRO = { argb: "FF000000" };
const BORDE = { style: "thin", color: NEGRO };
const BORDE_COMPLETO = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE };
const relleno = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

const FUENTE_ENCABEZADO = { name: "Calibri Light", bold: true, size: 7, color: { argb: "FFFFFFFF" } };
const FUENTE_TOTALES = { name: "Calibri Light", bold: true, size: 7, color: NEGRO };
const FUENTE_DATOS = { name: "Times New Roman", size: 8, color: NEGRO };
const AZUL = "FF002060";
const AMARILLO = "FFFFFF00";
const FORMATO_SOLES = '"S/"#,##0.00';
const FORMATO_SOLES_PUNTO = '"S/." #,##0.00';

const CARACTERES_POR_LINEA_MEDICAMENTO = 52; // columna F de ancho 45 con Times New Roman 8
const ALTO_LINEA = 11.25;

const letra = (col) => String.fromCharCode(64 + col);

// "2026-11-15" -> Date en UTC (Excel la muestra como 15/11/2026 sin desfases por zona horaria)
const aFecha = (fecha) => {
    const [anio, mes, dia] = String(fecha ?? "").slice(0, 10).split("-").map(Number);
    return anio && mes && dia ? new Date(Date.UTC(anio, mes - 1, dia)) : fecha ?? "";
};

const comoNumero = (valor) => {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
};

const normalizarRespuesta = (res) => (Array.isArray(res) ? res : Array.isArray(res?.pacientes) ? res.pacientes : []);

// Pacientes con al menos un medicamento (las especialidades vacías no ocupan filas)
const pacientesConEntregas = (pacientes) =>
    pacientes
        .map((p) => ({
            ...p,
            especialidades: (p.especialidades ?? []).filter((e) => (e.medicamentos ?? []).length),
        }))
        .filter((p) => p.especialidades.length);

const combinarYEstilizar = (hoja, desde, hasta, col) => {
    if (hasta > desde) hoja.mergeCells(desde, col, hasta, col);
};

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
        fila.eachCell({ includeEmpty: true }, (celda) => {
            celda.font = FUENTE_ENCABEZADO;
            celda.fill = relleno(AZUL);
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
                    comoNumero(med.unidades),
                    comoNumero(med.costoUnitario),
                ]);
                const r = fila.number;
                fila.getCell(9).value = {
                    formula: `H${r}*G${r}`,
                    result: comoNumero(med.unidades) * comoNumero(med.costoUnitario),
                };
                const lineas = Math.max(1, Math.ceil(String(med.medicamento ?? "").length / CARACTERES_POR_LINEA_MEDICAMENTO));
                fila.height = Math.max(22.5, lineas * ALTO_LINEA + 4);
            });

            const finEspecialidad = hoja.rowCount;
            const subtotal = especialidad.medicamentos.reduce(
                (s, m) => s + comoNumero(m.unidades) * comoNumero(m.costoUnitario),
                0
            );
            hoja.getCell(inicioEspecialidad, 10).value = {
                formula: `SUM(I${inicioEspecialidad}:I${finEspecialidad})`,
                result: subtotal,
            };
            combinarYEstilizar(hoja, inicioEspecialidad, finEspecialidad, 5);
            combinarYEstilizar(hoja, inicioEspecialidad, finEspecialidad, 10);
        });

        const finPaciente = hoja.rowCount;
        [1, 2, 3, 4].forEach((col) => combinarYEstilizar(hoja, inicioPaciente, finPaciente, col));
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
                wrapText: c === 2 || c === 5 || c === 6,
            };
            if (c <= 7) celda.fill = relleno("FFFFFFFF");
        }
        fila.getCell(4).numFmt = "dd/mm/yyyy";
        fila.getCell(8).numFmt = FORMATO_SOLES_PUNTO;
        fila.getCell(9).numFmt = FORMATO_SOLES;
        fila.getCell(10).numFmt = FORMATO_SOLES;
    }

    const totalGeneral = pacientes.reduce(
        (s, p) =>
            s +
            p.especialidades.reduce(
                (t, e) => t + e.medicamentos.reduce((u, m) => u + comoNumero(m.unidades) * comoNumero(m.costoUnitario), 0),
                0
            ),
        0
    );
    const filaSubtotal = ultimaFilaDatos + 1;
    const filaIgv = ultimaFilaDatos + 2;
    const filaTotal = ultimaFilaDatos + 3;
    const totales = [
        [filaSubtotal, "SUB TOTAL", `J${filaTotal}/1.18`, totalGeneral / 1.18],
        [filaIgv, "IGV (18%)", `J${filaTotal}-J${filaSubtotal}`, totalGeneral - totalGeneral / 1.18],
        [filaTotal, "TOTAL", `SUM(J${primeraFilaDatos}:J${ultimaFilaDatos})`, totalGeneral],
    ];
    totales.forEach(([r, etiqueta, formula, result]) => {
        const etiquetaCelda = hoja.getCell(`${letra(9)}${r}`);
        const valorCelda = hoja.getCell(`${letra(10)}${r}`);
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

