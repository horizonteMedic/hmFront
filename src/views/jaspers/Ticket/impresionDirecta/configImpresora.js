// Ajustes de la ticketera para la impresión directa por USB (comandos TSPL, el lenguaje de los
// drivers 4Barcode / TSC). Si el primer sticker de prueba sale mal, aquí se corrige:
//
//   - sale pequeño o enorme                   -> DPI (203 o 300)
//   - sale en blanco o con colores invertidos -> BIT_NEGRO (0 o 1)
//   - sale girado 180°                        -> DIRECCION (0 o 1)
//   - se salta etiquetas o no corta bien      -> GAP_MM
//   - sale muy claro o muy oscuro             -> DENSIDAD (0 a 15)

// Resolución del cabezal (puntos por pulgada). Mirar la ficha de la impresora.
export const DPI = 203;

// Valor del bit que imprime punto negro dentro del comando BITMAP de TSPL (0 = negro, 1 = blanco).
export const BIT_NEGRO = 0;

// Sentido de impresión: 0 o 1.
export const DIRECCION = 0;

// Separación entre stickers del rollo (mm).
export const GAP_MM = 3;

export const DENSIDAD = 8;

// Un píxel del dibujo se imprime negro si su luminosidad es menor a este valor (0-255).
export const UMBRAL_NEGRO = 150;

// Los datos se mandan por USB en bloques de este tamaño (bytes).
export const TAMANO_BLOQUE_USB = 16384;
