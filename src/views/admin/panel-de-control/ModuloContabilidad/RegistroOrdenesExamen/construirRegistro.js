const aNumero = (texto) => {
    const numero = Number(String(texto).replace(/[^0-9.-]/g, ""));
    return texto === "" || Number.isNaN(numero) ? null : numero;
};

// "28-11-2026 13:08:23" -> "2026-11-28T13:08:23"
const aFechaISO = (texto) => {
    const partes = String(texto).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?$/);
    if (!partes) return texto || null;
    const [, dia, mes, anio, hora = "00:00:00"] = partes;
    return `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}T${hora.length === 5 ? `${hora}:00` : hora.padStart(8, "0")}`;
};

// Body del guardado: una entrada por orden, con sus análisis y el norden asignado.
export const construirRegistro = ({ filas, asignaciones, laboratorio, nombreArchivo, usuario }) => {
    const ordenes = new Map();

    filas.forEach((fila) => {
        if (!ordenes.has(fila.clave)) {
            const { seleccion, auto } = asignaciones[fila.clave];
            ordenes.set(fila.clave, {
                cliente: fila.cliente,
                guia: fila.guia,
                fechaRegistroLaboratorio: aFechaISO(fila.fechaRegistro),
                cantidadPaciente: aNumero(fila.cantidadPaciente),
                orden: fila.orden,
                paciente: fila.paciente,
                documento: fila.documento,
                documentoLimpio: fila.documentoLimpio,
                edad: aNumero(fila.edad),
                sexo: fila.sexo,
                subTotal: aNumero(fila.subTotal),
                igv: aNumero(fila.igv),
                total: aNumero(fila.total),
                norden: seleccion.norden,
                nordenDni: seleccion.dni,
                nordenNombres: seleccion.nombres,
                nordenAuto: auto,
                analisis: [],
            });
        }
        ordenes.get(fila.clave).analisis.push({ codigo: fila.codigo, analisis: fila.analisis, monto: aNumero(fila.monto) });
    });

    return { laboratorio, nombreArchivo, usuarioRegistro: usuario, ordenes: [...ordenes.values()] };
};
