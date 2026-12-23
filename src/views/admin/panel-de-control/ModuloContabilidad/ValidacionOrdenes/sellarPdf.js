import jsPDF from "jspdf";
import { PDFDocument, degrees } from "pdf-lib";
import pdfjsLib from "../../../../config/pdjfConfig";
import drawSelloContabilidad from "../../../../jaspers/components/drawSelloContabilidad";

const PUNTOS_POR_MM = 72 / 25.4;
const ANCHO_SELLO = 81 * PUNTOS_POR_MM;
const ALTO_SELLO = (ANCHO_SELLO * 150) / 370; // proporción del diseño del sello
const POSICION = 0.64; // borde superior del sello, como fracción del alto de la página
const MARGEN = 8; // separación mínima con el texto de la guía
const PASO = 4;
const RESOLUCION = 400; // puntos por pulgada de la imagen del sello

// El sello va como imagen (PNG), no como texto y trazos, para que no se pueda editar en programas como Nitro
const crearSello = async (datos) => {
    const doc = new jsPDF({ unit: "pt", format: [ANCHO_SELLO, ALTO_SELLO], orientation: "landscape" });
    drawSelloContabilidad(doc, { x: 0, y: 0, ancho: ANCHO_SELLO, ...datos });

    const pdf = await pdfjsLib.getDocument({ data: doc.output("arraybuffer") }).promise;
    try {
        const pagina = await pdf.getPage(1);
        const viewport = pagina.getViewport({ scale: RESOLUCION / 72 });
        const lienzo = document.createElement("canvas");
        lienzo.width = Math.round(viewport.width);
        lienzo.height = Math.round(viewport.height);
        // intent "print": se dibuja aunque la pestaña esté en segundo plano. Fondo transparente por las esquinas redondeadas.
        await pagina.render({ canvasContext: lienzo.getContext("2d"), viewport, intent: "print", background: "rgba(0,0,0,0)" }).promise;
        const png = await new Promise((resolver) => lienzo.toBlob(resolver, "image/png"));
        if (!png) throw new Error("No se pudo convertir el sello en imagen.");
        return await png.arrayBuffer();
    } finally {
        pdf.destroy();
    }
};

// Franjas verticales [arriba, abajo] que ocupa el texto de la última página, medidas desde arriba.
// Un PDF escaneado no tiene texto: devuelve [] y el sello va en su posición normal.
const franjasDeTexto = async (bytes) => {
    try {
        const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
        try {
            const pagina = await pdf.getPage(pdf.numPages);
            const vista = pagina.getViewport({ scale: 1 });
            const { items } = await pagina.getTextContent();
            return items.filter((item) => item.str?.trim()).map((item) => {
                const [, base] = vista.convertToViewportPoint(item.transform[4], item.transform[5]);
                return [base - (item.height || 10), base + 2];
            });
        } finally {
            pdf.destroy();
        }
    } catch {
        return [];
    }
};

// Primera altura libre desde la posición normal hacia abajo; null si el sello taparía texto
const buscarEspacio = (franjas, altoPagina) => {
    for (let y = altoPagina * POSICION; y + ALTO_SELLO + MARGEN <= altoPagina; y += PASO) {
        if (franjas.every(([arriba, abajo]) => abajo < y - MARGEN || arriba > y + ALTO_SELLO + MARGEN)) return y;
    }
    return null;
};

// Pasa un punto de la página tal como se ve (origen abajo a la izquierda) a sus coordenadas internas
const aCoordenadas = (x, y, giro, { width, height }) => {
    if (giro === 90) return [width - y, x];
    if (giro === 180) return [width - x, height - y];
    if (giro === 270) return [y, height - x];
    return [x, y];
};

// Devuelve un Blob con el sello en la última página (o en una nueva si ahí no hay espacio). El archivo guardado no cambia.
export const sellarPdf = async (blob, datos) => {
    const bytes = await blob.arrayBuffer();
    const franjas = await franjasDeTexto(bytes);
    const pdf = await PDFDocument.load(bytes);
    const sello = await pdf.embedPng(await crearSello(datos));

    let pagina = pdf.getPages().at(-1);
    let caja = pagina.getCropBox();
    let giro = ((pagina.getRotation().angle % 360) + 360) % 360;
    const acostada = giro === 90 || giro === 270;
    const ancho = acostada ? caja.height : caja.width;
    const alto = acostada ? caja.width : caja.height;

    let arriba = buscarEspacio(franjas, alto);
    if (arriba === null) {
        pagina = pdf.addPage([ancho, alto]);
        caja = { x: 0, y: 0, width: ancho, height: alto };
        giro = 0;
        arriba = MARGEN * 5;
    }

    const [x, y] = aCoordenadas((ancho - ANCHO_SELLO) / 2, alto - arriba - ALTO_SELLO, giro, caja);
    pagina.drawImage(sello, { x: caja.x + x, y: caja.y + y, width: ANCHO_SELLO, height: ALTO_SELLO, rotate: degrees(giro) });
    return new Blob([await pdf.save()], { type: "application/pdf" });
};
