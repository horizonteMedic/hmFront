// Medidas y tamaños de letra del sticker (rollo de 80 x 50 mm de la Advance ADV-9026N).
// Los comparten la impresión por el diálogo del navegador (Ticket.jsx) y la directa por USB (impresionDirecta/).

export const ANCHO = 80;
export const ALTO = 50;

// Márgenes del sticker (mm). La impresora no imprime hasta el borde derecho, por eso ese margen es mayor.
// Si algo sigue cortándose, se sube el margen del lado afectado.
export const MARGEN = { arriba: 3, derecho: 7, abajo: 3, izquierdo: 4 };

// Ancho (mm) de la columna izquierda (filas de datos) y de las etiquetas «DNI» / «EDAD» dentro de ella.
// El resto del ancho es para el N° de orden.
export const COL_IZQUIERDA = 42;
export const COL_ETIQUETA = 11;

// Tamaños de letra (pt), del más grande al más pequeño. Se usa el primero que cabe.
export const FUENTES_NOMBRE = [10, 9, 8, 7];
export const FUENTES_DATO = [19, 17, 15, 13, 11, 9]; // DNI y edad
export const FUENTES_ORDEN = [52, 46, 40, 34, 30, 26];
export const FUENTE_ETIQUETA = 6;
export const FUENTE_FECHA = 8;
export const INTERLINEADO_NOMBRE = 1.15;
