import Swal from "sweetalert2";
import { getFetch } from "./apiHelpers";

// Búsqueda de N° de orden anteriores del paciente para copiar su información a un registro nuevo
// (mismo flujo que Antecedentes Patológicos). Los endpoints de historial solo reciben `nOrden` y
// devuelven una lista de órdenes anteriores `[{ norden, fecha_registro_..., ... }]`.
//
// Uso en un VerifyTR, DESPUÉS de las validaciones propias del formulario (sede, bloqueos, existencia):
//   const { norden: anterior } = await elegirNordenHistorial({ url, norden: nro, token });
//   if (anterior) -> cargar el reporte de `anterior` (sin datos del paciente ni firmas)
//   si no -> el flujo normal de registro nuevo.

const nordenDe = (item) => item?.norden ?? item?.nroden ?? item?.nOrden ?? item?.n_orden;

// Antecedentes devuelve `fecha_registro_antecedente`; los demás historiales (HistorialOrdenProjection) solo
// traen `fecha_apertura`. Se prefiere la fecha de registro y, si no hay, la de apertura.
const fechaDe = (item) => {
    if (!item) return "";
    const claves = Object.keys(item);
    const clave =
        claves.find((k) => /^fecha_?registro/i.test(k)) ??
        claves.find((k) => /fecha/i.test(k));
    return clave ? (item[clave] ?? "") : "";
};

const escaparHtml = (texto) =>
    String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

const ESTILO_ID = "swal-norden-styles";
const ESTILO_CSS = `
    .swal-norden-popup { padding-bottom: 1em; }
    .swal-norden-popup .swal2-title { margin: 0; padding: .5rem; font-size: 1.4em; }
    .swal-norden-popup .swal2-html-container { margin: 0.3em 0.9em 0; }
    .swal-norden-popup .swal2-radio {
        display: flex; flex-direction: column; align-items: stretch; gap: 6px; width: auto;
        overflow-y: auto; overflow-x: hidden; padding: 15px 6px 2px; margin: 1em 1em 0 !important;
    }
    .swal-norden-popup .swal2-radio label {
        display: flex; align-items: center; gap: 8px; margin: 0 !important; padding: 8px 12px;
        border: 1px solid #d7dde5; border-radius: 8px; background: #f8fafc; cursor: pointer;
        box-sizing: border-box; transition: border-color .15s ease, background-color .15s ease;
    }
    .swal-norden-popup .swal2-radio label:hover { border-color: #0d9488; background: #f0fdfa; }
    .swal-norden-popup .swal2-radio label:has(input:checked) {
        border-color: #0d9488; background: #e6fbf8; box-shadow: 0 0 0 1px #0d9488 inset;
    }
    .swal-norden-popup .swal2-radio input[type="radio"] {
        width: 16px; height: 16px; margin: 0; accent-color: #0d9488; flex-shrink: 0;
    }
    .swal-norden-popup .swal2-radio .swal2-label { margin: 0; font-size: 11px; color: #1f2937; text-align: left; }
    .swal-norden-popup .swal2-radio::-webkit-scrollbar { width: 6px; }
    .swal-norden-popup .swal2-radio::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
`;

/**
 * Pide el historial de N° de orden del paciente y, si hay anteriores, deja elegir uno.
 * Devuelve `{ norden, list }`: `norden` es el elegido (string) o `null` si no hay historial, hubo un error al
 * consultarlo o el usuario canceló. Nunca lanza: ante cualquier falla el formulario sigue como registro nuevo.
 */
export const elegirNordenHistorial = async ({ url, norden, token }) => {
    let list = [];
    try {
        const res = await getFetch(`${url}?nOrden=${norden}`, token);
        list = Array.isArray(res) ? res : [];
    } catch (error) {
        console.error("No se pudo consultar el historial de órdenes:", error);
    }
    // El N° de orden actual no se ofrece como origen de la copia.
    list = list.filter((item) => nordenDe(item) != null && String(nordenDe(item)) !== String(norden));
    if (list.length === 0) return { norden: null, list };

    const inputOptions = list.reduce((acc, item) => {
        const fecha = fechaDe(item);
        const empresa = item.empresa ? ` - ${escaparHtml(item.empresa)}` : "";
        acc[nordenDe(item)] = `N° ${nordenDe(item)}${fecha ? ` - ${escaparHtml(fecha)}` : ""}${empresa}`;
        return acc;
    }, {});

    const resultado = await Swal.fire({
        title: "Selecciona un N° de orden",
        html: `<p style="margin:0 0 4px;color:#64748b;font-size:12px;">Elige el registro anterior</p>`,
        input: "radio",
        inputOptions,
        inputValidator: (value) => {
            if (!value) return "Debes seleccionar una opción o cancelar para crear uno nuevo.";
        },
        showCancelButton: true,
        confirmButtonText: "Buscar",
        cancelButtonText: "Cancelar",
        allowOutsideClick: false,
        customClass: { popup: "swal-dinamico swal-norden-popup" },
        didOpen: () => {
            const popup = Swal.getPopup();
            const aplicarLayout = () => {
                const radios = popup.querySelector(".swal2-radio");
                popup.style.maxWidth = "350px";
                popup.style.width = "80vw";
                popup.style.maxHeight = "80vh";
                popup.style.display = "flex";
                popup.style.flexDirection = "column";
                popup.style.overflow = "hidden";
                ["swal2-title", "swal2-html-container", "swal2-actions"].forEach((c) => {
                    const el = popup.querySelector(`.${c}`);
                    if (el) el.style.flex = "0 0 auto";
                });
                if (radios) {
                    radios.style.flex = "1 1 auto";
                    radios.style.minHeight = "0";
                }
            };
            aplicarLayout();
            window.addEventListener("resize", aplicarLayout);
            popup._nordenResizeHandler = aplicarLayout;

            let style = document.getElementById(ESTILO_ID);
            if (!style) {
                style = document.createElement("style");
                style.id = ESTILO_ID;
                document.head.appendChild(style);
            }
            style.textContent = ESTILO_CSS;
        },
        willClose: () => {
            const popup = Swal.getPopup();
            if (popup?._nordenResizeHandler) {
                window.removeEventListener("resize", popup._nordenResizeHandler);
            }
        },
    });

    return { norden: resultado.value ?? null, list };
};
