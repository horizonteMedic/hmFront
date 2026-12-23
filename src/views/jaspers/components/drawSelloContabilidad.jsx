import { formatearFechaCorta } from "../../utils/formatDateUtils";
import { ALTO_EMBLEMA, TRAZO_EMBLEMA } from "./selloContabilidadEmblema";

// El sello se diseña en una cuadrícula de 370 x 150 y se escala al ancho pedido
const W = 370;
const H = 150;
const ANCHO_MM = 81;

const VERDE = [11, 107, 58];
const BLANCO = [255, 255, 255];
const mezcla = (a, b, t) => a.map((v, i) => Math.round(v * t + b[i] * (1 - t)));
const VERDE_TENUE = mezcla(VERDE, BLANCO, 0.5);
const BLANCO_TENUE = mezcla(BLANCO, VERDE, 0.6);

const fecha = (valor) => {
    if (!valor) return "";
    if (valor instanceof Date) return formatearFechaCorta(valor);
    const texto = String(valor).trim();
    return /^\d{4}-\d{2}-\d{2}/.test(texto) ? formatearFechaCorta(texto.slice(0, 10)) : texto;
};

// Números fijos por guía: cambian la trama de un sello a otro
const semillaDe = (texto) => {
    let h = 2166136261;
    return Array.from({ length: 8 }, (_, i) => {
        for (const ch of texto + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
        return h % 256;
    });
};

/**
 * Dibuja el sello "APROBADO POR CONTABILIDAD" de Horizonte Medic, en verde y con vectores.
 * El número de guía se repite en las líneas de fondo y en el marco.
 *
 * Uso:
 *   drawSelloContabilidad(doc, {
 *     x: 64, y: 160,
 *     numeroGuia: "CREF-1777105",
 *     fechaAprobacion: "2026-12-22",
 *     fechaGuia: "2026-12-01",
 *   });
 *
 * @param {jsPDF} doc
 * @param {object} datos
 * @param {number} datos.x esquina izquierda, en la unidad del documento (mm por defecto)
 * @param {number} datos.y esquina superior, en la unidad del documento
 * @param {string} datos.numeroGuia sin él no se dibuja nada
 * @param {string|Date} [datos.fechaAprobacion] "AAAA-MM-DD", "DD/MM/AAAA" o Date
 * @param {string|Date} [datos.fechaGuia] mismos formatos
 * @param {number} [datos.ancho] en la unidad del documento; por defecto equivale a 81 mm
 * @param {string} [datos.proveedor] laboratorio que emite la guía
 * @returns {{ancho: number, alto: number}|null} tamaño ocupado, para seguir maquetando
 */
const drawSelloContabilidad = (doc, { x, y, numeroGuia, fechaAprobacion, fechaGuia, ancho, proveedor = "SYNLAB" }) => {
    if (!numeroGuia) return null;

    const guia = String(numeroGuia).trim();
    const aprobado = fecha(fechaAprobacion);
    const emitida = fecha(fechaGuia);
    const semilla = semillaDe(`${guia}|${emitida}|${aprobado}`);

    const k = doc.internal.scaleFactor; // puntos por unidad del documento
    const anchoFinal = ancho ?? (ANCHO_MM * 72) / 25.4 / k;
    const s = anchoFinal / W;
    const X = (v) => x + v * s;
    const Y = (v) => y + v * s;

    const previo = {
        fuente: doc.getFont(),
        tam: doc.getFontSize(),
        texto: doc.getTextColor(),
        trazo: doc.getDrawColor(),
        relleno: doc.getFillColor(),
        grosor: doc.getLineWidth?.(),
    };
    doc.saveGraphicsState();
    doc.setLineDashPattern([], 0);
    doc.setLineCap("butt");
    doc.setLineJoin("round"); // con "miter", el borde blanco de letras como la M saca puntas que cortan los círculos

    // ---------- primitivas ----------
    const trazo = (color, grosor) => {
        doc.setDrawColor(...color);
        doc.setLineWidth(grosor * s);
    };
    const polilinea = (puntos) => {
        puntos.forEach(([px, py], i) => (i ? doc.lineTo(X(px), Y(py)) : doc.moveTo(X(px), Y(py))));
        doc.stroke();
    };
    const circulo = (cx, cy, r, grosor) => {
        trazo(VERDE, grosor);
        doc.circle(X(cx), Y(cy), r * s, "S");
    };
    const punto = (cx, cy, r) => {
        doc.setFillColor(...VERDE);
        doc.circle(X(cx), Y(cy), r * s, "F");
    };
    const fuente = (familia, tam) => {
        doc.setFont(familia, "bold");
        doc.setFontSize(tam * s * k);
    };
    const medir = (texto) => doc.getTextWidth(texto) / s; // en unidades de la cuadrícula
    const escribir = (texto, px, py, { color = VERDE, borde, grosor = 2.2, angulo = 0 } = {}) => {
        if (borde) {
            trazo(borde, grosor);
            doc.text(texto, X(px), Y(py), { angle: angulo, renderingMode: "stroke" });
        }
        doc.setTextColor(...color);
        doc.text(texto, X(px), Y(py), { angle: angulo, renderingMode: "fill" });
    };
    const centrado = (texto, cx, py, opciones) => escribir(texto, cx - medir(texto) / 2, py, opciones);
    // Letra suelta centrada en (cx, cy) y girada `rot` radianes en sentido horario
    const letra = (ch, cx, cy, rot, opciones) => {
        const w = medir(ch);
        escribir(ch, cx - (w / 2) * Math.cos(rot), cy - (w / 2) * Math.sin(rot), {
            ...opciones,
            angulo: (-rot * 180) / Math.PI,
        });
    };
    const textoEnArco = (texto, cx, cy, r, arriba, separacion) => {
        const total = medir(texto) + separacion * (texto.length - 1);
        let en = -total / 2;
        for (const ch of texto) {
            const w = medir(ch);
            const ang = (en + w / 2) / r;
            const t = arriba ? -Math.PI / 2 + ang : Math.PI / 2 - ang;
            const rot = arriba ? t + Math.PI / 2 : t - Math.PI / 2;
            letra(ch, cx + r * Math.cos(t), cy + r * Math.sin(t), rot, { borde: BLANCO });
            en += w + separacion;
        }
    };
    // Línea ondulada formada por el número de guía
    const lineaCodigo = (x0, x1, y0, fase, color) => {
        const patron = `${guia} · `;
        fuente("courier", 6.4);
        const w = medir("0"); // courier: todas las letras miden igual
        for (let px = x0, i = 0; px + w <= x1; px += w, i++) {
            const ch = patron[i % patron.length];
            if (ch === " ") continue;
            const xm = px + w / 2;
            const giro = Math.atan((1.8 / 15) * Math.cos(xm / 15 + fase));
            letra(ch, xm, y0 + 1.8 * Math.sin(xm / 15 + fase), giro, { color });
        }
    };
    const perimetro = (margen, r, avance) => {
        const x0 = margen, y0 = margen, x1 = W - margen, y1 = H - margen;
        const a = x1 - x0 - 2 * r, b = y1 - y0 - 2 * r, q = (Math.PI / 2) * r;
        const arco = (cx, cy, th) => [cx + r * Math.cos(th), cy + r * Math.sin(th), Math.cos(th), Math.sin(th)];
        const tramos = [
            [a, (t) => [x0 + r + t, y0, 0, -1]],
            [q, (t) => arco(x1 - r, y0 + r, -Math.PI / 2 + t / r)],
            [b, (t) => [x1, y0 + r + t, 1, 0]],
            [q, (t) => arco(x1 - r, y1 - r, t / r)],
            [a, (t) => [x1 - r - t, y1, 0, 1]],
            [q, (t) => arco(x0 + r, y1 - r, Math.PI / 2 + t / r)],
            [b, (t) => [x0, y1 - r - t, -1, 0]],
            [q, (t) => arco(x0 + r, y0 + r, Math.PI + t / r)],
        ];
        let resto = avance % (2 * a + 2 * b + 4 * q);
        for (const [largo, fn] of tramos) {
            if (resto <= largo) return fn(resto);
            resto -= largo;
        }
        return tramos[0][1](0);
    };

    // ---------- fondo ----------
    doc.setFillColor(...BLANCO);
    doc.roundedRect(x, y, anchoFinal, H * s, 14.8 * s, 14.8 * s, "F");
    for (let i = 0; i < 12; i++) lineaCodigo(15, W - 15, 25 + i * 9, i * 0.55 + semilla[1], VERDE_TENUE);

    // ---------- marco entrelazado ----------
    trazo(BLANCO, 14);
    doc.roundedRect(X(7), Y(7), (W - 14) * s, (H - 14) * s, 9 * s, 9 * s, "S");
    trazo(VERDE, 1.6);
    doc.roundedRect(X(0.8), Y(0.8), (W - 1.6) * s, (H - 1.6) * s, 14 * s, 14 * s, "S");
    trazo(VERDE, 0.7);
    doc.roundedRect(X(13), Y(13), (W - 26) * s, (H - 26) * s, 6 * s, 6 * s, "S");

    const largo = 2 * (W - 32) + 2 * (H - 32) + 2 * Math.PI * 9;
    const c1 = Math.round(largo / (13 + (semilla[3] % 4)));
    const c2 = 17 + (semilla[4] % 11);
    trazo(VERDE, 0.42);
    for (let n = 0; n < 5; n++) {
        polilinea(Array.from({ length: 1601 }, (_, i) => {
            const p = (i / 1600) * largo;
            const [px, py, nx, ny] = perimetro(7, 9, p);
            const off = 4.6 * Math.sin((2 * Math.PI * c1 * p) / largo + (n * 2 * Math.PI) / 5) *
                (0.65 + 0.35 * Math.cos((2 * Math.PI * c2 * p) / largo + n));
            return [px + nx * off, py + ny * off];
        }));
    }

    // ---------- microtexto ----------
    fuente("courier", 5);
    const micro = `${guia}·${aprobado}·APROBADO POR CONTABILIDAD·HORIZONTE MEDIC·`;
    const letras = Math.floor((W - 44) / medir("0"));
    const renglon = micro.repeat(Math.ceil(letras / micro.length)).slice(0, letras);
    escribir(renglon, 22, 17.6);
    escribir(renglon, 22, H - 14.4);

    // ---------- medallón ----------
    const cx = 77, cy = 75;
    const lobulos = 26 + (semilla[5] % 10);
    circulo(cx, cy, 53, 1.4);
    trazo(VERDE, 0.42);
    for (let n = 0; n < 5; n++) {
        polilinea(Array.from({ length: 721 }, (_, i) => {
            const a = (i / 720) * 2 * Math.PI;
            const r = 48.2 + 3.35 * Math.sin(lobulos * a + (n * 2 * Math.PI) / 5) * (0.7 + 0.3 * Math.cos(7 * a + n));
            return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        }));
    }
    circulo(cx, cy, 43.5, 0.8);
    fuente("helvetica", 7.7);
    textoEnArco("HORIZONTE MEDIC", cx, cy, 34, true, 0.35);
    textoEnArco("POLICLÍNICO", cx, cy, 39.6, false, 1.1);
    punto(cx - 37.2, cy + 3, 1.7);
    punto(cx + 37.2, cy + 3, 1.7);
    circulo(cx, cy, 31.2, 0.9);

    // emblema: primero el borde blanco que lo separa del fondo y luego el relleno
    const anchoEmblema = 49.3;
    const ex = cx - anchoEmblema / 2;
    const ey = cy - (anchoEmblema * ALTO_EMBLEMA) / 2;
    const emblema = () => {
        for (const [c, ...v] of TRAZO_EMBLEMA) {
            const p = v.map((n, i) => (i % 2 ? Y(ey + n * anchoEmblema) : X(ex + n * anchoEmblema)));
            if (c === "M") doc.moveTo(...p);
            else if (c === "L") doc.lineTo(...p);
            else doc.curveTo(...p);
        }
    };
    trazo(BLANCO, 2.2);
    emblema();
    doc.stroke();
    doc.setFillColor(...VERDE);
    emblema();
    doc.fill();

    // ---------- panel ----------
    const px = 148, pw = 200, medio = px + pw / 2;
    fuente("helvetica", 31);
    centrado("APROBADO", medio, 47, { borde: BLANCO });

    fuente("helvetica", 13.5);
    const titulo = "POR CONTABILIDAD";
    const separacion = (pw - 12 - medir(titulo)) / (titulo.length - 1);
    let tx = px + 6;
    for (const ch of titulo) {
        escribir(ch, tx, 64, { borde: BLANCO });
        tx += medir(ch) + separacion;
    }

    doc.setFillColor(...VERDE);
    doc.rect(X(px), Y(71), pw * s, 34 * s, "F");
    for (let i = 0; i < 4; i++) lineaCodigo(px + 2, px + pw - 2, 77.5 + i * 8.2, i * 0.8 + semilla[6], BLANCO_TENUE);
    fuente("helvetica", 25);
    const tam = Math.min(25, (25 * (pw - 8)) / medir(guia));
    fuente("helvetica", tam);
    centrado(guia, medio, 88 + tam * 0.36, { color: BLANCO, borde: VERDE, grosor: 3.4 });

    if (aprobado) {
        fuente("helvetica", 10);
        centrado(`APROBADO EL ${aprobado}`, medio, 117.5, { borde: BLANCO, grosor: 2.6 });
    }
    fuente("helvetica", 9);
    centrado([emitida && `GUÍA DEL ${emitida}`, proveedor].filter(Boolean).join(" · "), medio, 128.5, {
        borde: BLANCO,
        grosor: 2.6,
    });

    // deja el documento como estaba para lo que se dibuje después
    doc.restoreGraphicsState();
    doc.setFont(previo.fuente.fontName, previo.fuente.fontStyle);
    doc.setFontSize(previo.tam);
    doc.setTextColor(previo.texto);
    doc.setDrawColor(previo.trazo);
    doc.setFillColor(previo.relleno);
    if (previo.grosor !== undefined) doc.setLineWidth(previo.grosor);

    return { ancho: anchoFinal, alto: H * s };
};

export default drawSelloContabilidad;
