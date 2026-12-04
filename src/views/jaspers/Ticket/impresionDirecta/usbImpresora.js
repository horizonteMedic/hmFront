// Envío de datos a la impresora por WebUSB (Chrome en Android, con la impresora por cable USB/OTG).
// Android pide una confirmación al elegir la impresora la primera vez; después Chrome la recuerda
// y se imprime sin volver a preguntar.

import { TAMANO_BLOQUE_USB } from "./configImpresora";

const CLASE_IMPRESORA = 7;

export class ErrorImpresora extends Error {
    constructor(mensaje, { cancelado = false } = {}) {
        super(mensaje);
        this.name = "ErrorImpresora";
        this.cancelado = cancelado;
        this.mensajeUsuario = mensaje;
    }
}

// Interfaz y endpoint de salida (bulk OUT) del dispositivo; se prefiere la de clase «impresora»
function ubicarSalida(dispositivo) {
    const candidatos = [];
    for (const configuracion of dispositivo.configurations ?? []) {
        for (const interfaz of configuracion.interfaces) {
            for (const alterna of interfaz.alternates) {
                const salida = alterna.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
                if (!salida) continue;
                candidatos.push({
                    configuracion: configuracion.configurationValue,
                    interfaz: interfaz.interfaceNumber,
                    alterna: alterna.alternateSetting,
                    endpoint: salida.endpointNumber,
                    esImpresora: alterna.interfaceClass === CLASE_IMPRESORA,
                });
            }
        }
    }
    return candidatos.find((c) => c.esImpresora) ?? candidatos[0] ?? null;
}

async function obtenerDispositivo() {
    // Impresora ya autorizada en una impresión anterior: no necesita gesto del usuario
    const autorizados = (await navigator.usb.getDevices()).filter(ubicarSalida);
    if (autorizados.length) return autorizados[0];

    try {
        return await navigator.usb.requestDevice({ filters: [] });
    } catch (error) {
        if (error.name === "NotFoundError") throw new ErrorImpresora("No se eligió ninguna impresora.", { cancelado: true });
        if (error.name === "SecurityError") {
            throw new ErrorImpresora("Para autorizar la impresora toca otra vez el botón de imprimir (o usa «Probar impresora»).");
        }
        throw error;
    }
}

export async function enviarAImpresora(datos) {
    const dispositivo = await obtenerDispositivo();
    const destino = ubicarSalida(dispositivo);
    if (!destino) throw new ErrorImpresora("El dispositivo USB elegido no parece una impresora.");

    try {
        await dispositivo.open();
        if (dispositivo.configuration?.configurationValue !== destino.configuracion) {
            await dispositivo.selectConfiguration(destino.configuracion);
        }
        await dispositivo.claimInterface(destino.interfaz);
        if (destino.alterna) await dispositivo.selectAlternateInterface(destino.interfaz, destino.alterna);

        for (let i = 0; i < datos.length; i += TAMANO_BLOQUE_USB) {
            await dispositivo.transferOut(destino.endpoint, datos.slice(i, i + TAMANO_BLOQUE_USB));
        }
        await dispositivo.releaseInterface(destino.interfaz).catch(() => {});
    } catch (error) {
        if (error instanceof ErrorImpresora) throw error;
        console.error("Error USB de impresión", error);
        if (error.name === "NetworkError" || error.name === "InvalidStateError") {
            throw new ErrorImpresora(
                "No se pudo comunicar con la impresora. Revisa el cable y que ninguna app de impresión la esté usando."
            );
        }
        throw new ErrorImpresora(`No se pudo imprimir: ${error.message}`);
    } finally {
        await dispositivo.close().catch(() => {});
    }
}
