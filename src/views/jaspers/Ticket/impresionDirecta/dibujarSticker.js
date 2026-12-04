// Dibuja el sticker en un canvas, con las mismas medidas y reglas de ajuste que la versión HTML de
// Ticket.jsx, para mandarlo a la impresora como imagen. Todo en negro: la térmica no imprime grises.

import {
    ALTO,
    ANCHO,
    COL_ETIQUETA,
    COL_IZQUIERDA,
    FUENTE_ETIQUETA,
    FUENTE_FECHA,
    FUENTES_DATO,
    FUENTES_NOMBRE,
    FUENTES_ORDEN,
    INTERLINEADO_NOMBRE,
    MARGEN,
} from "../stickerConfig";
import { DPI } from "./configImpresora";

const FAMILIA = "Arial, Helvetica, sans-serif";
const INTERLINEADO_ETIQUETA = 1.15;
const INTERLINEADO_DATO = 1.05;

const mm = (valor) => (valor * DPI) / 25.4;
const pt = (valor) => (valor * DPI) / 72;
const fuente = (px, negrita = true) => `${negrita ? "bold " : ""}${px}px ${FAMILIA}`;

// Escribe una línea de texto dentro de una caja de alto `altoLinea` que empieza en `arriba`,
// con el mismo reparto de interlineado que usa CSS (para que quede igual que en la versión HTML).
function escribir(ctx, texto, x, arriba, altoLinea, px, alineacion = "left") {
    ctx.textAlign = alineacion;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(texto, x, arriba + (altoLinea - 1.117 * px) / 2 + 0.905 * px);
}

// Parte el texto en líneas que no pasen de `ancho`; una palabra más larga que la línea se corta por letras
function partirEnLineas(ctx, texto, ancho) {
    const lineas = [];
    let actual = "";
    const agregar = (palabra) => {
        const prueba = actual ? `${actual} ${palabra}` : palabra;
        if (ctx.measureText(prueba).width <= ancho) {
            actual = prueba;
            return;
        }
        if (actual) lineas.push(actual);
        actual = "";
        if (ctx.measureText(palabra).width <= ancho) {
            actual = palabra;
            return;
        }
        for (const letra of palabra) {
            if (actual && ctx.measureText(actual + letra).width > ancho) {
                lineas.push(actual);
                actual = "";
            }
            actual += letra;
        }
    };
    texto.split(/\s+/).filter(Boolean).forEach(agregar);
    if (actual) lineas.push(actual);
    return lineas;
}

// Letra más grande del nombre con la que cabe en 2 líneas; si no, en 3
function ajustarNombre(ctx, texto, ancho) {
    for (const maxLineas of [2, 3]) {
        for (const tam of FUENTES_NOMBRE) {
            ctx.font = fuente(pt(tam));
            const lineas = partirEnLineas(ctx, texto, ancho);
            if (lineas.length <= maxLineas) return { tam, lineas };
        }
    }
    const tam = FUENTES_NOMBRE[FUENTES_NOMBRE.length - 1];
    ctx.font = fuente(pt(tam));
    return { tam, lineas: partirEnLineas(ctx, texto, ancho) };
}

// Letra más grande de `fuentes` con la que todos los textos caben en `ancho` (comparten tamaño)
function ajustarAncho(ctx, textos, ancho, fuentes) {
    const caben = (tam) => {
        ctx.font = fuente(pt(tam));
        return textos.every((texto) => ctx.measureText(texto).width <= ancho);
    };
    return fuentes.find(caben) ?? fuentes[fuentes.length - 1];
}

export function dibujarSticker({ nombres, edad, dni, fecha, norden }) {
    const canvas = document.createElement("canvas");
    // El ancho debe ser múltiplo de 8: la impresora recibe 8 puntos por byte
    canvas.width = Math.ceil(mm(ANCHO) / 8) * 8;
    canvas.height = Math.round(mm(ALTO));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.strokeStyle = "#000";

    const x0 = mm(MARGEN.izquierdo);
    const y0 = mm(MARGEN.arriba);
    const altoCuerpo = mm(ALTO - MARGEN.arriba - MARGEN.abajo);
    const anchoCuerpo = mm(ANCHO - MARGEN.izquierdo - MARGEN.derecho);
    const anchoIzquierda = mm(COL_IZQUIERDA);
    const gap = mm(3);

    // ── Columna izquierda: PACIENTE / nombre, DNI, EDAD (centrada en vertical) ────────
    const anchoTexto = anchoIzquierda - mm(2);
    const pxEtiqueta = pt(FUENTE_ETIQUETA);
    const altoEtiqueta = pxEtiqueta * INTERLINEADO_ETIQUETA;

    const nombre = ajustarNombre(ctx, nombres, anchoTexto);
    const altoLineaNombre = pt(nombre.tam) * INTERLINEADO_NOMBRE;
    const altoBloqueNombre = altoEtiqueta + mm(0.8) + altoLineaNombre * nombre.lineas.length;

    const tamDato = ajustarAncho(ctx, [dni, edad], anchoTexto - mm(COL_ETIQUETA), FUENTES_DATO);
    const pxDato = pt(tamDato);
    const altoFila = pxDato * INTERLINEADO_DATO;

    const altoIzquierda = altoBloqueNombre + gap + altoFila + gap + altoFila;
    let y = y0 + Math.max(0, (altoCuerpo - altoIzquierda) / 2);

    ctx.font = fuente(pxEtiqueta, false);
    escribir(ctx, "PACIENTE", x0, y, altoEtiqueta, pxEtiqueta);
    y += altoEtiqueta + mm(0.8);
    ctx.font = fuente(pt(nombre.tam));
    for (const linea of nombre.lineas) {
        escribir(ctx, linea, x0, y, altoLineaNombre, pt(nombre.tam));
        y += altoLineaNombre;
    }
    y += gap;

    for (const [etiqueta, valor] of [["DNI", dni], ["EDAD", edad]]) {
        ctx.font = fuente(pxEtiqueta, false);
        // la etiqueta queda en la línea base del dato, como `align-items: baseline` en la versión HTML
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        const base = y + (altoFila - 1.117 * pxDato) / 2 + 0.905 * pxDato;
        ctx.fillText(etiqueta, x0, base);
        ctx.font = fuente(pxDato);
        ctx.fillText(valor, x0 + mm(COL_ETIQUETA), base);
        y += altoFila + gap;
    }

    // ── Separador vertical punteado ──────────────────────────────────────────────────
    const grosor = Math.max(2, mm(0.3));
    const xLinea = x0 + anchoIzquierda;
    ctx.lineWidth = grosor;
    ctx.setLineDash([mm(1), mm(0.8)]);
    ctx.beginPath();
    ctx.moveTo(xLinea + grosor / 2, y0);
    ctx.lineTo(xLinea + grosor / 2, y0 + altoCuerpo);
    ctx.stroke();
    ctx.setLineDash([]);

    // ── Columna derecha: N° ORDEN, número grande y fecha ─────────────────────────────
    const xDerecha = xLinea + grosor + mm(2);
    const anchoDerecha = x0 + anchoCuerpo - xDerecha;
    const centroX = xDerecha + anchoDerecha / 2;
    const pxFecha = pt(FUENTE_FECHA);
    const altoFecha = pxFecha * INTERLINEADO_ETIQUETA;

    ctx.font = fuente(pxEtiqueta, false);
    escribir(ctx, "N° ORDEN", centroX, y0, altoEtiqueta, pxEtiqueta, "center");

    const tamOrden = ajustarAncho(ctx, [norden], anchoDerecha, FUENTES_ORDEN);
    const pxOrden = pt(tamOrden);
    const arribaCentro = y0 + altoEtiqueta;
    const altoCentro = altoCuerpo - altoEtiqueta - altoFecha;
    ctx.font = fuente(pxOrden);
    escribir(ctx, norden, centroX, arribaCentro + (altoCentro - pxOrden) / 2, pxOrden, pxOrden, "center");

    ctx.font = fuente(pxFecha, false);
    escribir(ctx, fecha, centroX, y0 + altoCuerpo - altoFecha, altoFecha, pxFecha, "center");

    return canvas;
}
