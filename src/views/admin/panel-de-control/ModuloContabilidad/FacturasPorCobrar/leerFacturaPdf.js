import pdfjsLib from "../../../../config/pdjfConfig";
import { agruparEnLineas, extraerFactura } from "./extraerFactura";

// File -> datos de la factura (ver extraerFactura). Un PDF escaneado no tiene texto: devuelve los datos vacíos.
export const leerFacturaPdf = async (archivo) => {
    const tarea = pdfjsLib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false });
    try {
        const pdf = await tarea.promise;
        const lineas = [];
        for (let n = 1; n <= pdf.numPages; n++) {
            const pagina = await pdf.getPage(n);
            lineas.push(...agruparEnLineas((await pagina.getTextContent()).items));
        }
        return extraerFactura(lineas);
    } finally {
        tarea.destroy();
    }
};
