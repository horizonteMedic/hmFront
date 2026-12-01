// Convierte el dibujo del sticker (canvas) en los comandos TSPL que entiende la ticketera:
// el sticker viaja como una imagen monocroma (BITMAP), de modo que no depende de fuentes de la impresora.

import { ALTO, ANCHO } from "../stickerConfig";
import { BIT_NEGRO, DENSIDAD, DIRECCION, GAP_MM, UMBRAL_NEGRO } from "./configImpresora";

const codificador = new TextEncoder();

// Imagen -> bytes, 8 puntos por byte, de izquierda a derecha y de arriba abajo
function aMapaDeBits(canvas) {
    const { width, height } = canvas;
    const pixeles = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    const bytesPorFila = width / 8;
    const bits = new Uint8Array(bytesPorFila * height);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const luz = 0.299 * pixeles[i] + 0.587 * pixeles[i + 1] + 0.114 * pixeles[i + 2];
            const negro = pixeles[i + 3] > 0 && luz < UMBRAL_NEGRO;
            const bit = negro ? BIT_NEGRO : 1 - BIT_NEGRO;
            if (bit) bits[y * bytesPorFila + (x >> 3)] |= 0x80 >> (x & 7);
        }
    }
    return { bits, bytesPorFila, alto: height };
}

export function construirTspl(canvas, copias = 1) {
    const { bits, bytesPorFila, alto } = aMapaDeBits(canvas);
    const cabecera = codificador.encode(
        [
            `SIZE ${ANCHO} mm,${ALTO} mm`,
            `GAP ${GAP_MM} mm,0 mm`,
            `DIRECTION ${DIRECCION}`,
            "REFERENCE 0,0",
            `DENSITY ${DENSIDAD}`,
            "CLS",
            `BITMAP 0,0,${bytesPorFila},${alto},0,`,
        ].join("\r\n") // el último comando sigue con los datos de la imagen, sin salto de línea
    );
    const final = codificador.encode(`\r\nPRINT ${copias},1\r\n`);

    const comando = new Uint8Array(cabecera.length + bits.length + final.length);
    comando.set(cabecera, 0);
    comando.set(bits, cabecera.length);
    comando.set(final, cabecera.length + bits.length);
    return comando;
}
