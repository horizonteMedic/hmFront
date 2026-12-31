import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClipboardCheck, faFileCirclePlus, faFileInvoiceDollar, faTags } from "@fortawesome/free-solid-svg-icons";
import { useAuthStore } from "../../../../store/auth";
import SectionWithBack from "../ModuloSalud/SectionWithBack";
import RegistroOrdenesExamen from "./RegistroOrdenesExamen/RegistroOrdenesExamen";
import ValidacionOrdenes from "./ValidacionOrdenes/ValidacionOrdenes";
import TarifarioSynlab from "./TarifarioSynlab/TarifarioSynlab";
import FacturasPorCobrar from "./FacturasPorCobrar/FacturasPorCobrar";

const sections = [
    { vista: "Registro Ordenes Examen", label: "Registro Órdenes Examen", icon: faFileCirclePlus, component: RegistroOrdenesExamen },
    // `vista` es la clave del permiso en el backend: no cambia aunque cambie el nombre visible
    { vista: "Validacion de Ordenes", label: "Gestión de Órdenes y Guías", icon: faClipboardCheck, component: ValidacionOrdenes },
    { vista: "Tarifario SynLab", label: "Tarifario SynLab", icon: faTags, component: TarifarioSynlab },
    { vista: "Facturas por Cobrar", label: "Facturas por Cobrar", icon: faFileInvoiceDollar, component: FacturasPorCobrar },
];

const ModuloContabilidad = () => {
    const [activa, setActiva] = useState(null);
    const navigate = useNavigate();
    const listView = useAuthStore((state) => state.listView);

    return (
        <div className="mx-auto overflow-hidden w-full relative">
            <div className="bg-white rounded-lg overflow-hidden shadow-md relative py-8">
                {activa ? (
                    <SectionWithBack title={activa.label} onBack={() => setActiva(null)}>
                        <activa.component />
                    </SectionWithBack>
                ) : (
                    <>
                        <div className="w-full flex items-center justify-start gap-4 mb-4 max-w-[95%] mx-auto">
                            <button
                                className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold px-4 py-2 rounded shadow border border-gray-300"
                                onClick={() => navigate("/panel-de-control")}
                            >
                                ← Atrás
                            </button>
                        </div>
                        <div className="w-4/5 flex justify-center gap-12 mt-10 flex-wrap mx-auto">
                            {sections
                                .filter((section) => listView.includes(section.vista))
                                .map((section) => (
                                    <button
                                        type="button"
                                        key={section.vista}
                                        className="flex flex-col items-center justify-center bg-[#edeff2] rounded-xl w-[140px] h-[140px] p-2 transition-all duration-200 ease-out hover:scale-105 hover:-translate-y-2"
                                        onClick={() => setActiva(section)}
                                    >
                                        <span className="text-[#fc6b03] text-4xl mb-2">
                                            <FontAwesomeIcon icon={section.icon} />
                                        </span>
                                        <span className="font-bold text-base text-[#1a2536] text-center mt-2">{section.label}</span>
                                    </button>
                                ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ModuloContabilidad;
