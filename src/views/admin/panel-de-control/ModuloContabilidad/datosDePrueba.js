// Simulación del backend para probar el módulo. Los datos quedan en este navegador (localStorage).
import { ahoraISO } from "./fechas";

const CLAVE = "contabilidad-datos-prueba";

const esperar = (valor) => new Promise((resolve) => setTimeout(() => resolve(valor), 400));

const leer = () => {
    try {
        return JSON.parse(localStorage.getItem(CLAVE)) ?? [];
    } catch {
        return [];
    }
};

const escribir = (ordenes) => localStorage.setItem(CLAVE, JSON.stringify(ordenes));

export const borrarDatosDePrueba = () => localStorage.removeItem(CLAVE);

export const registrar = async ({ laboratorio, usuarioRegistro, nombreArchivo, ordenes }) => {
    const guardadas = leer();
    const repetida = ordenes.find((nueva) => guardadas.some((o) => o.laboratorio === laboratorio && o.orden === nueva.orden));
    if (repetida) throw new Error(`La orden ${repetida.orden} ya fue registrada.`);

    const fechaRegistro = ahoraISO();
    const base = Date.now();
    escribir([...guardadas, ...ordenes.map((orden, i) => ({
        ...orden,
        id: base + i,
        laboratorio,
        nombreArchivo,
        usuarioRegistro,
        fechaRegistro,
        estado: "PENDIENTE",
        usuarioAprobacion: null,
        fechaAprobacion: null,
    }))]);
    return esperar({ registradas: ordenes.length });
};

export const listar = ({ laboratorio, fechaInicio, fechaFin }) =>
    esperar(leer().filter((orden) => {
        const fecha = orden.fechaRegistro.slice(0, 10);
        return orden.laboratorio === laboratorio && fecha >= fechaInicio && fecha <= fechaFin;
    }));

export const validar = (id, { aprobado, usuario }) => {
    const ordenes = leer().map((orden) => orden.id !== id ? orden : {
        ...orden,
        estado: aprobado ? "APROBADO" : "NO_APROBADO",
        usuarioAprobacion: usuario,
        fechaAprobacion: ahoraISO(),
    });
    escribir(ordenes);
    return esperar(ordenes.find((orden) => orden.id === id));
};
