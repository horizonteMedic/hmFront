// Lectura de la guía "ORDENES REGISTRADAS" de SynLab.
// Aquí no se usa pdfjs: se trabaja con las líneas de texto que ya devolvió (ver leerGuiaPdf.js).

// Datos de cada fila (una por análisis)
export const COLUMNAS = [
    { key: "cliente", titulo: "Cliente" },
    { key: "guia", titulo: "Guía" },
    { key: "fechaRegistro", titulo: "Fecha Registro" },
    { key: "cantidadPaciente", titulo: "Cantidad Paciente" },
    { key: "orden", titulo: "Orden" },
    { key: "paciente", titulo: "Paciente" },
    { key: "documento", titulo: "# Documento" },
    { key: "edad", titulo: "Edad" },
    { key: "sexo", titulo: "Sexo" },
    { key: "subTotal", titulo: "Sub Total" },
    { key: "igv", titulo: "Igv" },
    { key: "total", titulo: "Total" },
    { key: "codigo", titulo: "Codigo" },
    { key: "analisis", titulo: "Análisis" },
    { key: "monto", titulo: "Monto" },
];

const MONTO = "([\\d,]+\\.\\d{2})";
const INICIO_ORDEN = /^\d{9,}\s/;
// orden, paciente, documento (puede faltar), edad, sexo, #, tipo, subtotal, igv, total
const ORDEN = new RegExp(`^(\\d{9,})\\s+(.*?)(?:\\s+(\\S*\\d\\S*))?\\s+(\\d{1,3})\\s+([MF])\\s+\\d+\\s+\\S.*?\\s+${MONTO}\\s+${MONTO}\\s+${MONTO}$`);
const ANALISIS = new RegExp(`^(\\S+)\\s+(.+?)\\s+${MONTO}$`);
// Cabecera y pie, que se repiten en cada página
const FUERA_DE_TABLA = /^(ORDENES REGISTRADAS|Estado:|LOCAL:|CLIENTE:|# ORDEN|Pacientes:|P[aá]gina \d)/i;

const aNumero = (texto) => Number(texto.replace(/,/g, ""));

// "99-48169251-1" -> "48169251". Cualquier otro formato se respeta tal cual (puede venir vacío).
export const limpiarDocumento = (documento) => documento.match(/^\d+-([^-]+)-\d+$/)?.[1].trim() ?? documento;

// Devuelve una fila por análisis. Lanza Error si algo no se pudo leer: nunca devuelve una guía incompleta.
export const extraerGuia = (lineas, guia) => {
    const texto = lineas.join("\n");
    if (!texto.trim()) throw new Error("El PDF no tiene texto (¿es un escaneo?).");
    if (!/ORDENES REGISTRADAS/i.test(texto)) throw new Error("No es una guía de órdenes registradas de SynLab.");

    const ordenes = [];
    let actual = null; // orden a la que pertenecen las líneas siguientes
    lineas.forEach((linea) => {
        if (FUERA_DE_TABLA.test(linea)) return;
        if (/^ENVASE\b/.test(linea)) {
            actual = null; // sigue el resumen de envases
            return;
        }
        if (INICIO_ORDEN.test(linea)) {
            const partes = linea.match(ORDEN);
            if (!partes) throw new Error(`No se pudo leer la orden ${linea.split(/\s/)[0]}.`);
            const [, orden, paciente, documento = "", edad, sexo, subTotal, igv, total] = partes;
            actual = { orden, paciente, documento, edad, sexo, subTotal, igv, total, analisis: [] };
            ordenes.push(actual);
            return;
        }
        if (!actual) return;
        const partes = linea.match(ANALISIS);
        if (partes) actual.analisis.push({ codigo: partes[1], analisis: partes[2], monto: partes[3] });
        else if (actual.analisis.length) actual.analisis.at(-1).analisis += ` ${linea}`; // nombre partido en dos líneas
        else actual.paciente += ` ${linea}`;
    });

    if (!ordenes.length) throw new Error("El PDF no tiene órdenes.");
    const sinAnalisis = ordenes.find((orden) => !orden.analisis.length);
    if (sinAnalisis) throw new Error(`No se pudieron leer los análisis de la orden ${sinAnalisis.orden}.`);

    // Lo leído tiene que cuadrar con el subtotal del pie (el margen es por el redondeo de cada orden)
    const subTotalPie = [...texto.matchAll(new RegExp(`SubTotal:\\s*${MONTO}`, "g"))].at(-1)?.[1];
    const subTotalLeido = ordenes.reduce((suma, orden) => suma + aNumero(orden.subTotal), 0);
    if (!subTotalPie || Math.abs(aNumero(subTotalPie) - subTotalLeido) > 0.01 * ordenes.length + 0.001) {
        throw new Error(`Las órdenes leídas suman ${subTotalLeido.toFixed(2)}, pero el subtotal de la guía es ${subTotalPie ?? "ilegible"}.`);
    }

    const comunes = {
        guia,
        cliente: texto.match(/^CLIENTE:\s*(?:\d+\s*-\s*)?(.+)$/m)?.[1] ?? "",
        fechaRegistro: texto.match(/FECHA:\s*(\d{2}\/\d{2}\/\d{4})/)?.[1] ?? "",
        cantidadPaciente: [...texto.matchAll(/Pacientes:\s*(\d+)/g)].at(-1)?.[1] ?? "",
    };
    return ordenes.flatMap(({ analisis, ...orden }) => {
        const documentoLimpio = limpiarDocumento(orden.documento);
        // Las filas de una misma orden (varios análisis) comparten el norden
        const clave = `${guia}|${orden.orden}|${documentoLimpio}|${orden.paciente}`;
        return analisis.map((item) => ({ ...comunes, ...orden, ...item, documentoLimpio, clave }));
    }).map((fila, n) => ({ ...fila, id: `${guia}-${n}` }));
};
