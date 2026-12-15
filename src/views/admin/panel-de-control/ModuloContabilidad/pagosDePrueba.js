// SIMULACIÓN del backend de pagos (aún no existe): los pagos quedan en este navegador (localStorage).
// Se borra junto con USAR_PAGOS_DE_PRUEBA cuando el endpoint PUT /{id}/pago esté desplegado.
import { ahoraISO } from "./fechas";

const CLAVE = "contabilidad-pagos-prueba";

const esperar = (valor) => new Promise((resolve) => setTimeout(() => resolve(valor), 400));

const leer = () => {
    try {
        return JSON.parse(localStorage.getItem(CLAVE)) ?? {};
    } catch {
        return {};
    }
};

// Une a cada orden del listado el pago que se guardó para ella
export const conPagosDePrueba = (ordenes) => {
    const pagos = leer();
    return ordenes.map((orden) => (pagos[orden.id] ? { ...orden, pago: pagos[orden.id] } : orden));
};

export const registrarPagoDePrueba = (orden, pago) => {
    const guardado = { ...pago, usuarioRegistroPago: pago.usuario, fechaRegistroPago: ahoraISO() };
    delete guardado.usuario;
    try {
        localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), [orden.id]: guardado }));
    } catch {
        // sin almacenamiento disponible: el pago solo vive en pantalla
    }
    return esperar({ ...orden, pago: guardado });
};
