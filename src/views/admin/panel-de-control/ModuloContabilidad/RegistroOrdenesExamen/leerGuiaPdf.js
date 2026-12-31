import pdfjsLib from "../../../../config/pdjfConfig";
import { agruparEnLineas } from "../FacturasPorCobrar/extraerFactura";
import { esPdf, guiaDeArchivo } from "../guias";
import { leerCodigo39 } from "./codigo39";
import { extraerGuia } from "./extraerGuia";

const OSCURO = 128;
const { ImageKind, OPS } = pdfjsLib;

// Una línea horizontal de la imagen, a un cuarto de su altura (abajo va el número impreso)
const filaDePixeles = ({ width, height, data, kind }) => {
    const y = Math.floor(height / 4);
    if (kind === ImageKind.GRAYSCALE_1BPP) {
        const bytesPorFila = Math.ceil(width / 8);
        return Array.from({ length: width }, (_, x) => !((data[y * bytesPorFila + (x >> 3)] >> (7 - (x % 8))) & 1));
    }
    const canales = kind === ImageKind.RGBA_32BPP ? 4 : 3;
    return Array.from({ length: width }, (_, x) => data[(y * width + x) * canales] < OSCURO);
};

// Guía del código de barras; null si no se encontró o no se pudo leer
const guiaDelCodigo = async (pagina) => {
    const { fnArray, argsArray } = await pagina.getOperatorList();
    for (let i = 0; i < fnArray.length; i++) {
        if (fnArray[i] !== OPS.paintImageXObject) continue;
        const [nombre] = argsArray[i];
        const objetos = nombre.startsWith("g_") ? pagina.commonObjs : pagina.objs;
        const imagen = await new Promise((resolve) => objetos.get(nombre, resolve));
        const guia = imagen?.data && guiaDeArchivo(leerCodigo39(filaDePixeles(imagen)) ?? "");
        if (guia) return guia;
    }
    return null;
};

// File -> { guia, filas, verificada }. Lanza Error con un mensaje para el usuario.
// verificada: false si no se pudo leer el código de barras para compararlo con el nombre del archivo.
export const leerGuiaPdf = async (archivo) => {
    if (!esPdf(archivo)) throw new Error("No es un PDF.");
    const guia = guiaDeArchivo(archivo.name);
    if (!guia) throw new Error("El nombre no contiene la guía (ej. CREF-1777933).");

    const tarea = pdfjsLib.getDocument({
        data: new Uint8Array(await archivo.arrayBuffer()),
        isEvalSupported: false,
        isOffscreenCanvasSupported: false, // para recibir los píxeles de las imágenes
    });
    try {
        const pdf = await tarea.promise.catch(() => {
            throw new Error("No se pudo abrir el PDF.");
        });
        const lineas = [];
        for (let n = 1; n <= pdf.numPages; n++) {
            const pagina = await pdf.getPage(n);
            lineas.push(...agruparEnLineas((await pagina.getTextContent()).items));
        }
        const filas = extraerGuia(lineas, guia);

        const guiaImpresa = await guiaDelCodigo(await pdf.getPage(1)).catch(() => null);
        if (guiaImpresa && guiaImpresa !== guia) {
            throw new Error(`El nombre no coincide: el PDF es de la guía ${guiaImpresa}.`);
        }
        return { guia, filas, verificada: Boolean(guiaImpresa) };
    } finally {
        tarea.destroy();
    }
};
