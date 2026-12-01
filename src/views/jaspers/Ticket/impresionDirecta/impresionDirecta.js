// Impresión del sticker directo a la ticketera, sin el diálogo de impresión del navegador.
//
// Solo se usa en Android: allí el diálogo de Chrome no ve la ADV-9026N y había que instalar otra app.
// En Windows el driver ya es dueño del USB, por eso la PC sigue usando el diálogo normal.

import { dibujarSticker } from "./dibujarSticker";
import { construirTspl } from "./tspl";
import { enviarAImpresora } from "./usbImpresora";

export { ErrorImpresora } from "./usbImpresora";

export const impresionDirectaDisponible = () =>
    typeof navigator !== "undefined" &&
    "usb" in navigator &&
    window.isSecureContext &&
    /Android/i.test(navigator.userAgent);

// Si el usuario cierra el selector de impresoras no se imprime nada y no es un error.
// Cualquier otro fallo se lanza como ErrorImpresora, con `mensajeUsuario` listo para mostrar.
export async function imprimirDirecto(sticker) {
    try {
        await enviarAImpresora(construirTspl(dibujarSticker(sticker)));
    } catch (error) {
        if (!error.cancelado) throw error;
    }
}

export const imprimirPrueba = () =>
    imprimirDirecto({
        nombres: "PACIENTE DE PRUEBA APELLIDO LARGO",
        edad: "30 años",
        dni: "12345678",
        fecha: new Date().toLocaleDateString("es-PE"),
        norden: "123",
    });
