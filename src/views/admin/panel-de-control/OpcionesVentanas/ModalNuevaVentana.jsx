import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner, faXmark } from "@fortawesome/free-solid-svg-icons";
import CamposVentana from "./CamposVentana";
import { validarNombreVentana } from "./arbolUtils";

export default function ModalNuevaVentana({ idPadreInicial, ventanas, onCrear, onCerrar }) {
    const [valores, setValores] = useState({
        nombre: "", rutaVista: "", descripcion: "", estado: true, idPadre: idPadreInicial,
    });
    const [intentado, setIntentado] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");
    const errorNombre = validarNombreVentana(valores.nombre, valores.idPadre, ventanas);

    useEffect(() => {
        document.getElementById("nueva-nombre")?.focus();
    }, []);

    useEffect(() => {
        const alPresionar = (e) => e.key === "Escape" && !guardando && onCerrar();
        window.addEventListener("keydown", alPresionar);
        return () => window.removeEventListener("keydown", alPresionar);
    }, [guardando, onCerrar]);

    const enviar = async (e) => {
        e.preventDefault();
        setIntentado(true);
        if (errorNombre) return;
        setGuardando(true);
        setError("");
        try {
            await onCrear(valores);
        } catch (err) {
            setError(err.message);
            setGuardando(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-[16px]">
            <form
                onSubmit={enviar}
                role="dialog"
                aria-modal="true"
                aria-labelledby="titulo-nueva-ventana"
                className="max-h-full w-full max-w-[620px] overflow-y-auto rounded-xl bg-white shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-slate-200 px-[24px] py-[16px]">
                    <h2 id="titulo-nueva-ventana" className="text-[17px] font-semibold text-primario">Nueva ventana</h2>
                    <button type="button" onClick={onCerrar} disabled={guardando} aria-label="Cerrar" className="p-[8px] text-slate-400 hover:text-slate-700">
                        <FontAwesomeIcon icon={faXmark} className="h-[16px]" />
                    </button>
                </div>
                <div className="p-[24px]">
                    <CamposVentana
                        prefijo="nueva"
                        valores={valores}
                        ventanas={ventanas}
                        errorNombre={intentado ? errorNombre : ""}
                        avisoNombre="Usa el mismo nombre que reconoce el código del sistema."
                        onCambiar={(campo, valor) => setValores((v) => ({ ...v, [campo]: valor }))}
                    />
                    {error && <p role="alert" className="mt-[16px] rounded-lg bg-red-50 px-[12px] py-[10px] text-[13px] text-red-700">{error}</p>}
                </div>
                <div className="flex justify-end gap-[10px] border-t border-slate-200 px-[24px] py-[14px]">
                    <button type="button" onClick={onCerrar} disabled={guardando} className="rounded-lg px-[16px] py-[9px] text-[13px] font-medium text-slate-600 hover:bg-slate-100">
                        Cancelar
                    </button>
                    <button type="submit" disabled={guardando} className="rounded-lg bg-primario px-[16px] py-[9px] text-[13px] font-semibold text-white hover:bg-[#2f435c] disabled:opacity-60">
                        {guardando && <FontAwesomeIcon icon={faSpinner} spin className="mr-[8px]" />}
                        Crear ventana
                    </button>
                </div>
            </form>
        </div>
    );
}
