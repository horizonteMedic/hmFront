// Lectura de la representación impresa (PDF) de una factura electrónica de SUNAT.
// Aquí no se usa pdfjs: se trabaja con los textos que ya devolvió (ver leerFacturaPdf.js).

// RUC con los que factura Horizonte: sirven para distinguir al emisor del cliente
export const RUCS_EMISOR = ["20477167561"];

const TOLERANCIA_LINEA = 2; // puntos: textos a esa distancia vertical están en la misma línea
const MONTO = "(?:[^\\d\\s]+\\s*)?([\\d,]+\\.\\d{2})"; // "S/ 1,233.88" -> "1,233.88"

// Une los textos de una página en líneas, de arriba abajo y de izquierda a derecha
export const agruparEnLineas = (textos) => {
    const lineas = [];
    textos
        .filter((texto) => texto.str.trim())
        .map((texto) => ({ x: texto.transform[4], y: texto.transform[5], texto: texto.str.trim() }))
        .sort((a, b) => b.y - a.y)
        .forEach((parte) => {
            const ultima = lineas.at(-1);
            if (ultima && ultima.y - parte.y <= TOLERANCIA_LINEA) ultima.partes.push(parte);
            else lineas.push({ y: parte.y, partes: [parte] });
        });
    return lineas.map(({ partes }) => partes.sort((a, b) => a.x - b.x).map((parte) => parte.texto).join(" "));
};

const aNumero = (texto) => (texto ? Number(texto.replace(/,/g, "")) : null);
const aISO = (fecha) => (fecha ? fecha.split("/").reverse().join("-") : "");

const leerMoneda = (texto) => {
    if (/D[OÓ]LAR/i.test(texto)) return "USD";
    return /SOL/i.test(texto) ? "PEN" : "";
};

// Lo que no se encuentra queda en "" o null, para que el usuario lo complete.
export const extraerFactura = (lineas) => {
    const texto = lineas.join("\n");
    const buscar = (patron) => texto.match(patron)?.[1]?.trim() ?? "";
    const monto = (etiqueta) => aNumero(buscar(new RegExp(`${etiqueta}\\s*:\\s*${MONTO}`)));

    const rucs = [...texto.matchAll(/\bRUC\s*:\s*(\d{11})\b/g)].map(([, ruc]) => ruc);
    const inicioCuotas = texto.search(/Total de Cuotas/i);
    const cuotas = inicioCuotas === -1 ? [] : [...texto.slice(inicioCuotas).matchAll(/(\d+)\s+(\d{2}\/\d{2}\/\d{4})\s+([\d,]+\.\d{2})/g)]
        .map(([, numero, fecha, valor]) => ({ numero: Number(numero), fechaVencimiento: aISO(fecha), monto: aNumero(valor) }))
        .sort((a, b) => a.numero - b.numero);

    return {
        tieneTexto: Boolean(texto.trim()),
        // En mayúsculas: solo el título. El pie también menciona "factura electrónica"
        esOtroDocumento: !/FACTURA\s+ELECTR[OÓ]NICA/.test(texto) && /(NOTA DE (CR[EÉ]DITO|D[EÉ]BITO)|BOLETA)/.test(texto),
        rucEmisor: rucs[0] ?? "", // está en el recuadro superior, antes que el del cliente
        numero: buscar(/\b([EF][A-Z0-9]{3}-\d{1,8})\b/),
        rucCliente: rucs.slice(1).find((ruc) => !RUCS_EMISOR.includes(ruc)) ?? "",
        razonSocial: buscar(/Señor\(es\)\s*:\s*([^\n]+)/).replace(/^'+|'+$/g, "").trim(),
        moneda: leerMoneda(buscar(/Tipo de Moneda\s*:\s*([^\n]+)/)),
        fechaEmision: aISO(buscar(/Fecha de Emisión\s*:\s*(\d{2}\/\d{2}\/\d{4})/)),
        alContado: /Forma de pago:\s*Contado/i.test(texto),
        diasCredito: aNumero(buscar(/CR[EÉ]DITO\s+(?:A\s+)?(\d+)\s+D[IÍ]AS/i)),
        subTotal: monto("Valor Venta"),
        igv: monto("IGV"),
        total: monto("Importe Total"),
        porcentajeDetraccion: aNumero(buscar(/Porcentaje de detracción:\s*([\d.]+)/)),
        montoDetraccion: monto("Monto detracción"),
        neto: monto("Monto neto pendiente de pago"),
        totalCuotas: aNumero(buscar(/Total de Cuotas\s*:\s*(\d+)/)),
        cuotas,
    };
};
