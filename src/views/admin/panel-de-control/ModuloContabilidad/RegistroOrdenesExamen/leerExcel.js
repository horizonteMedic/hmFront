import * as XLSX from "xlsx";

// Columnas que se rescatan del Excel del laboratorio; el resto se ignora.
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

// Compara encabezados sin importar tildes, mayúsculas ni espacios.
const normalizar = (texto) =>
    String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "").toLowerCase();

// "99-48169251-1" -> "48169251". Cualquier otro formato se respeta tal cual (puede venir vacío).
export const limpiarDocumento = (valor) => {
    // Si Excel guardó el DNI como número, se perdieron los ceros de la izquierda
    const texto = typeof valor === "number" ? String(valor).padStart(8, "0") : String(valor ?? "").trim();
    const conGuiones = texto.match(/^\d+-([^-]+)-\d+$/);
    return conGuiones ? conGuiones[1].trim() : texto;
};

// Lee la primera hoja y devuelve una fila por cada fila del Excel. Lanza Error con un mensaje para el usuario.
export const leerExcelSynlab = async (archivo) => {
    const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array" });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    const opciones = { header: 1, defval: "", blankrows: false };
    const textos = XLSX.utils.sheet_to_json(hoja, { ...opciones, raw: false }); // como se ve en Excel
    const crudos = XLSX.utils.sheet_to_json(hoja, { ...opciones, raw: true });

    const encabezados = (textos[0] ?? []).map(normalizar);
    const indices = COLUMNAS.map((columna) => encabezados.indexOf(normalizar(columna.titulo)));
    const faltantes = COLUMNAS.filter((_, i) => indices[i] === -1).map((columna) => columna.titulo);
    if (faltantes.length) throw new Error(`Al Excel le faltan las columnas: ${faltantes.join(", ")}`);

    const filas = textos.slice(1).map((celdas, n) => {
        const fila = { id: n };
        COLUMNAS.forEach((columna, i) => {
            fila[columna.key] = String(celdas[indices[i]] ?? "").trim();
        });
        const indiceDocumento = indices[COLUMNAS.findIndex((columna) => columna.key === "documento")];
        fila.documentoLimpio = limpiarDocumento(crudos[n + 1]?.[indiceDocumento]);
        // Las filas de una misma orden (varios análisis) comparten el norden
        fila.clave = fila.orden ? `${fila.orden}|${fila.documentoLimpio}|${fila.paciente}` : `fila-${n}`;
        return fila;
    }).filter((fila) => fila.orden || fila.paciente || fila.documento);

    if (!filas.length) throw new Error("El Excel no tiene filas para registrar.");
    return filas;
};
