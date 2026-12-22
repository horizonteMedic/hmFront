import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../../../../../store/auth";
import ModalBase from "../../../ModuloSalud/components/ModalBase";
import BuscadorTexto from "../../../ModuloSalud/components/BuscadorTexto";
import { MAX_SUGERENCIAS, MIN_LETRAS, sugerirTarifas } from "../../../../../components/tarifarioSynlab/apiTarifario";
import { useConsulta, useFavoritos, useValorDiferido } from "../../../../../components/tarifarioSynlab/hooks";
import TablaTarifas, { soles } from "../../../../../components/tarifarioSynlab/TablaTarifas";
import PestanasTarifario from "../../../../../components/tarifarioSynlab/PestanasTarifario";

// Laboratorio solo ve el precio para el cliente: nunca consultar aquí endpoints con costo o sobreprecio.
const COLUMNAS = [{ titulo: "Precio", valor: (t) => soles(t.precioFinal), className: "font-bold text-primario" }];

export default function ModalTarifarioSynlab({ onClose }) {
    const token = useAuthStore((state) => state.token);
    const favoritos = useFavoritos();
    const [vista, setVista] = useState("buscar");
    const [texto, setTexto] = useState("");

    useEffect(() => {
        const cerrarConEsc = (e) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", cerrarConEsc);
        return () => document.removeEventListener("keydown", cerrarConEsc);
    }, [onClose]);

    const buscado = useValorDiferido(texto.trim());
    const suficiente = buscado.length >= MIN_LETRAS;

    const consultar = useCallback(() => sugerirTarifas(buscado, token), [buscado, token]);
    const { datos, cargando, error } = useConsulta(suficiente ? consultar : null);

    return (
        <ModalBase title="Tarifario SynLab" onClose={onClose} maxWidth="max-w-[760px]" titleClassName="text-[15px]">
            <div className="flex min-h-[70vh] flex-col gap-3">
                {favoritos.error && <p role="alert" className="text-[12px] text-red-600">{favoritos.error}</p>}

                <PestanasTarifario vista={vista} onCambiar={setVista} totalFavoritos={favoritos.favoritos.length} />

                {vista === "buscar" ? (
                    <>
                        <BuscadorTexto value={texto} onChange={setTexto} placeholder="Buscar por nombre o código" className="text-[13px] [&_input]:py-2.5 [&_input]:pl-11 [&_svg]:left-4" />
                        {!suficiente ? (
                            // Sin nada escrito se muestran los favoritos; si no hay, la indicación para buscar.
                            favoritos.favoritos.length ? (
                                <div className="flex flex-col gap-2">
                                    <p className="text-[12px] text-gray-500">Sus favoritos. Escriba al menos {MIN_LETRAS} letras para buscar otros.</p>
                                    <TablaTarifas filas={favoritos.favoritos} columnas={COLUMNAS} favoritos={favoritos} />
                                </div>
                            ) : (
                                <p className="py-8 text-center text-[12px] text-gray-500">
                                    {favoritos.cargando ? "Cargando favoritos..." : `Escriba al menos ${MIN_LETRAS} letras para buscar.`}
                                </p>
                            )
                        ) : error ? (
                            <p role="alert" className="text-[12px] text-red-600">{error}</p>
                        ) : !datos ? (
                            <p className="py-8 text-center text-[12px] text-gray-500">Buscando...</p>
                        ) : (
                            <div className={`flex flex-col gap-2 ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
                                <TablaTarifas filas={datos} columnas={COLUMNAS} favoritos={favoritos} />
                                {datos.length === MAX_SUGERENCIAS && (
                                    <p className="text-[11px] text-gray-500">Se muestran los {MAX_SUGERENCIAS} más parecidos. Escriba más para precisar.</p>
                                )}
                            </div>
                        )}
                    </>
                ) : (
                    <TablaTarifas
                        filas={favoritos.favoritos}
                        columnas={COLUMNAS}
                        favoritos={favoritos}
                        vacio={favoritos.cargando ? "Cargando favoritos..." : "Aún no tiene favoritos. Márquelos con la estrella en el buscador."}
                    />
                )}
            </div>
        </ModalBase>
    );
}
