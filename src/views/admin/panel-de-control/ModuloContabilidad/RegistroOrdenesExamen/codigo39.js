// Lectura del código de barras (Code 39) que SynLab imprime como imagen en la guía.
// Cada carácter son 9 franjas, barra y espacio alternados: "n" angosta, "w" ancha. Solo los que usa una guía.
const CARACTERES = {
    nnnwwnwnn: "0", wnnwnnnnw: "1", nnwwnnnnw: "2", wnwwnnnnn: "3", nnnwwnnnw: "4",
    wnnwwnnnn: "5", nnwwwnnnn: "6", nnnwnnwnw: "7", wnnwnnwnn: "8", nnwwnnwnn: "9",
    wnwnnwnnn: "C", wnnnnnwwn: "R", wnnnwwnnn: "E", nnwnwwnnn: "F", nwnnnnwnw: "-", nwnnwnwnn: "*",
};
const FRANJAS = 9;
const FIN = "nwnnwnwn"; // asterisco sin su última barra, que al final del código SynLab la dibuja más ancha

// fila: true por cada píxel oscuro -> texto sin los asteriscos de inicio y fin; null si no es un código legible
export const leerCodigo39 = (fila) => {
    const anchos = [];
    const inicio = fila.indexOf(true);
    if (inicio === -1) return null;
    for (let x = inicio; x < fila.length; x++) {
        if (x > inicio && fila[x] === fila[x - 1]) anchos[anchos.length - 1]++;
        else anchos.push(1);
    }

    const corte = Math.min(...anchos) * 1.5;
    let texto = "";
    // Entre caracteres hay un espacio de separación, que se salta
    for (let i = 0; i + FRANJAS <= anchos.length; i += FRANJAS + 1) {
        const patron = anchos.slice(i, i + FRANJAS).map((ancho) => (ancho > corte ? "w" : "n")).join("");
        if (i > 0 && patron.startsWith(FIN)) return texto.slice(1);
        if (!CARACTERES[patron] || (i === 0 && CARACTERES[patron] !== "*")) return null;
        texto += CARACTERES[patron];
    }
    return null;
};
