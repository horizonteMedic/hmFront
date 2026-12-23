// "CREF-1777105_APROBADO.pdf" -> "CREF-1777105"; null si el nombre no contiene una guía
export const guiaDeArchivo = (nombre) => {
    const numero = nombre.match(/CREF[-_ ]*(\d+)/i)?.[1];
    return numero ? `CREF-${numero}` : null;
};

export const esPdf = (archivo) => archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name);

// Una guía está aprobada solo cuando todas sus órdenes lo están
export const estadoDeGuia = (ordenes) => {
    if (ordenes.length && ordenes.every((orden) => orden.estado === "APROBADO")) return "APROBADO";
    return ordenes.some((orden) => orden.estado === "NO_APROBADO") ? "NO_APROBADO" : "PENDIENTE";
};

// Fecha en que se aprobó la última de sus órdenes
export const fechaAprobacionDeGuia = (ordenes) => ordenes.map((orden) => orden.fechaAprobacion ?? "").sort().at(-1);
