// "CREF-1777105_APROBADO.pdf" -> "CREF-1777105"; null si el nombre no contiene una guía
export const guiaDeArchivo = (nombre) => {
    const numero = nombre.match(/CREF[-_ ]*(\d+)/i)?.[1];
    return numero ? `CREF-${numero}` : null;
};

export const esPdf = (archivo) => archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name);

const SUBIDAS_SIMULTANEAS = 3;

// Ejecuta la tarea (async) con cada elemento, de a pocos a la vez. La tarea maneja sus propios errores.
export const procesarEnParalelo = async (elementos, tarea) => {
    const cola = [...elementos];
    const procesar = async () => {
        while (cola.length) await tarea(cola.shift());
    };
    await Promise.all(Array.from({ length: SUBIDAS_SIMULTANEAS }, procesar));
};

// Una guía está aprobada solo cuando todas sus órdenes lo están
export const estadoDeGuia = (ordenes) => {
    if (ordenes.length && ordenes.every((orden) => orden.estado === "APROBADO")) return "APROBADO";
    return ordenes.some((orden) => orden.estado === "NO_APROBADO") ? "NO_APROBADO" : "PENDIENTE";
};

// Por qué no se puede subir o reemplazar el PDF de la guía; "" si se puede.
// Basta una orden aprobada para que el backend lo rechace, aunque la guía aún no figure como aprobada.
export const motivoSinSubida = (guia, ordenes) => {
    if (!guia) return "Estas órdenes no tienen número de guía.";
    return ordenes.some((orden) => orden.estado === "APROBADO") ? "La guía ya tiene una orden aprobada: su PDF no se puede cambiar." : "";
};

// Fecha en que se aprobó la última de sus órdenes
export const fechaAprobacionDeGuia = (ordenes) => ordenes.map((orden) => orden.fechaAprobacion ?? "").sort().at(-1);
