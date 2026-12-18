/**
 * Partes del cuerpo afectadas (Historias Clínicas asistenciales).
 * =================================================================================================================
 * El backend recibe y devuelve `partesCuerpoAfectadas` como lista de textos en MAYÚSCULAS, p. ej.
 * ["MANO DERECHA", "ANTEBRAZO DERECHO"]. Siempre hay que mandar la lista completa.
 *
 * La figura va en vista FRONTAL: el lado DERECHO del paciente queda a la IZQUIERDA de quien mira. Las coordenadas son
 * del viewBox 0 0 200 400 de FiguraCuerpo.
 */

export const TIPO_DIAGNOSTICO_ACCIDENTE_TRABAJO = "ACCIDENTE DE TRABAJO";

// La sección (y la lista que se envía) solo aplica con tipo de diagnóstico ACCIDENTE DE TRABAJO: el backend solo guarda
// las partes en ese caso.
export const aplicaPartesCuerpo = (tipoDiagnostico) => tipoDiagnostico === TIPO_DIAGNOSTICO_ACCIDENTE_TRABAJO;

// Texto como lo guarda el backend: en mayúsculas, sin tildes (la Ñ se conserva) y con un solo espacio entre palabras.
export const normalizarParte = (texto) =>
  String(texto ?? "")
    .toUpperCase()
    .replace(/Ñ/g, "\uE000")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uE000/g, "Ñ")
    .replace(/\s+/g, " ")
    .trim();

// Lista del backend -> lista del formulario (normalizada y sin repetidos). Si no viene, lista vacía.
export const partesDesdeBackend = (valor) =>
  Array.isArray(valor) ? [...new Set(valor.map(normalizarParte).filter(Boolean))] : [];

// ===== Figura =====
// La figura es una SILUETA (unión de formas suaves: cabeza, cuello, tronco, brazos, manos, piernas y pies) recortada en
// regiones: cada región es un polígono "de corte" que se dibuja recortado por la silueta (clipPath), así las regiones
// siguen el contorno del cuerpo y quedan separadas por líneas finas. Se define el lado DERECHO del paciente (izquierda
// de la figura) y el izquierdo se obtiene reflejando sobre x = 100.

const reflejarPuntos = (puntos) => puntos.map(([x, y]) => [200 - x, y]);
const reflejarPath = (d) => d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${200 - Number(x)} ${y}`);

const BRAZO_DER = "M 64 80 C 54 82 49 94 49 108 C 48 125 47 140 46 152 C 44 170 42 188 41 204 L 53 206 C 55 190 58 172 60 154 C 62 140 65 126 67 110 Z";
const PIERNA_DER = "M 70 200 C 69 232 73 258 77 280 C 78 302 80 330 82 356 L 96 356 C 96 330 97 304 97 284 C 98 262 99 238 99 218 Z";

// Formas cuya unión es la silueta.
export const SILUETA = [
  { tipo: "ellipse", cx: 100, cy: 34, rx: 19, ry: 23 },
  { tipo: "rect", x: 91, y: 52, width: 18, height: 24, rx: 4 },
  {
    tipo: "path",
    d: "M 100 70 C 118 70 132 72 138 82 C 141 90 138 100 133 108 C 131 130 127 148 126 165 C 128 180 131 195 130 214 C 120 220 106 224 100 224 C 94 224 80 220 70 214 C 69 195 72 180 74 165 C 73 148 69 130 67 108 C 62 100 59 90 62 82 C 68 72 82 70 100 70 Z",
  },
  { tipo: "path", d: BRAZO_DER },
  { tipo: "path", d: reflejarPath(BRAZO_DER) },
  { tipo: "ellipse", cx: 46, cy: 216, rx: 8.5, ry: 13 },
  { tipo: "ellipse", cx: 154, cy: 216, rx: 8.5, ry: 13 },
  { tipo: "path", d: PIERNA_DER },
  { tipo: "path", d: reflejarPath(PIERNA_DER) },
  { tipo: "ellipse", cx: 87, cy: 362, rx: 11, ry: 6.5 },
  { tipo: "ellipse", cx: 113, cy: 362, rx: 11, ry: 6.5 },
];

// Polígonos de corte del lado derecho del paciente: [nombre derecho, nombre izquierdo, puntos].
const PARES = [
  ["HOMBRO DERECHO", "HOMBRO IZQUIERDO", [[30, 72], [80, 72], [74, 98], [30, 98]]],
  ["BRAZO DERECHO", "BRAZO IZQUIERDO", [[25, 98], [74, 98], [68, 112], [68, 148], [25, 148]]],
  ["CODO DERECHO", "CODO IZQUIERDO", [[25, 148], [68, 148], [68, 160], [25, 160]]],
  ["ANTEBRAZO DERECHO", "ANTEBRAZO IZQUIERDO", [[20, 160], [68, 160], [68, 205], [20, 205]]],
  ["MANO DERECHA", "MANO IZQUIERDA", [[15, 205], [68, 205], [68, 240], [15, 240]]],
  ["MUSLO DERECHO", "MUSLO IZQUIERDO", [[55, 222], [100, 222], [100, 272], [55, 272]]],
  ["RODILLA DERECHA", "RODILLA IZQUIERDA", [[55, 272], [100, 272], [100, 292], [55, 292]]],
  ["PIERNA DERECHA", "PIERNA IZQUIERDA", [[55, 292], [100, 292], [100, 352], [55, 352]]],
  ["PIE DERECHO", "PIE IZQUIERDO", [[55, 352], [100, 352], [100, 380], [55, 380]]],
];

// Partes del centro (una sola), también como polígonos de corte.
const CENTRALES = [
  ["CABEZA", [[60, 0], [140, 0], [140, 56], [60, 56]]],
  ["CUELLO", [[80, 56], [120, 56], [120, 72], [80, 72]]],
  ["TORAX", [[80, 72], [120, 72], [126, 98], [132, 112], [132, 135], [68, 135], [68, 112], [74, 98]]],
  ["ABDOMEN", [[68, 135], [132, 135], [132, 172], [68, 172]]],
  ["CADERA", [[66, 172], [134, 172], [134, 222], [66, 222]]],
];

const aPuntos = (puntos) => puntos.map(([x, y]) => `${x},${y}`).join(" ");

export const REGIONES_CUERPO = [
  ...CENTRALES.map(([nombre, puntos]) => ({ nombre, puntos: aPuntos(puntos) })),
  ...PARES.flatMap(([der, izq, puntos]) => [
    { nombre: der, puntos: aPuntos(puntos) },
    { nombre: izq, puntos: aPuntos(reflejarPuntos(puntos)) },
  ]),
];

// Sugerencias para agregar a mano lo que la figura no tiene (vista posterior, partes pequeñas, órganos).
export const SUGERENCIAS_PARTES = [
  ...REGIONES_CUERPO.map((region) => region.nombre),
  "CARA",
  "OJO DERECHO",
  "OJO IZQUIERDO",
  "OIDO DERECHO",
  "OIDO IZQUIERDO",
  "NARIZ",
  "BOCA",
  "ESPALDA",
  "ESPALDA ALTA",
  "ESPALDA BAJA",
  "COLUMNA",
  "GLUTEOS",
  "MUÑECA DERECHA",
  "MUÑECA IZQUIERDA",
  "DEDO PULGAR DERECHO",
  "DEDO PULGAR IZQUIERDO",
  "DEDO INDICE DERECHO",
  "DEDO INDICE IZQUIERDO",
  "DEDO MEDIO DERECHO",
  "DEDO MEDIO IZQUIERDO",
  "DEDO ANULAR DERECHO",
  "DEDO ANULAR IZQUIERDO",
  "DEDO MEÑIQUE DERECHO",
  "DEDO MEÑIQUE IZQUIERDO",
  "TOBILLO DERECHO",
  "TOBILLO IZQUIERDO",
  "DEDOS DEL PIE DERECHO",
  "DEDOS DEL PIE IZQUIERDO",
  "MULTIPLES PARTES",
];
