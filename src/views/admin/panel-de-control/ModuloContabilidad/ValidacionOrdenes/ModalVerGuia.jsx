import { useEffect, useState } from "react";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { obtenerPdfGuia } from "../controllerContabilidad";
import { sellarPdf } from "./sellarPdf";

// Si la guía está aprobada, el PDF se muestra con el sello de contabilidad
export default function ModalVerGuia({ laboratorio, guia, aprobada, fechaAprobacion, fechaGuia, token, onClose }) {
    const [url, setUrl] = useState("");
    const [error, setError] = useState("");
    const [sinSello, setSinSello] = useState(false);

    useEffect(() => {
        let vigente = true;
        let creada = "";
        setUrl("");
        setError("");
        setSinSello(false);

        const cargar = async () => {
            try {
                let pdf = await obtenerPdfGuia({ laboratorio, guia }, token);
                let falloSello = false;
                if (aprobada) {
                    try {
                        pdf = await sellarPdf(pdf, { numeroGuia: guia, fechaAprobacion, fechaGuia, proveedor: laboratorio });
                    } catch (e) {
                        console.error("No se pudo poner el sello:", e);
                        falloSello = true; // p. ej. un PDF protegido: se muestra igual, sin sello
                    }
                }
                if (!vigente) return;
                creada = URL.createObjectURL(pdf);
                setSinSello(falloSello);
                setUrl(creada);
            } catch (e) {
                if (vigente) setError(e.message);
            }
        };
        cargar();

        return () => {
            vigente = false;
            if (creada) URL.revokeObjectURL(creada);
        };
    }, [laboratorio, guia, aprobada, fechaAprobacion, fechaGuia, token]);

    return (
        <ModalBase title={`Guía ${guia}`} onClose={onClose} maxWidth="max-w-5xl">
            {error && <p role="alert" className="mb-0 py-8 text-center text-red-600">{error}</p>}
            {!error && !url && <p className="mb-0 py-8 text-center text-gray-500">Cargando PDF...</p>}
            {sinSello && <p role="alert" className="mb-3 text-sm text-amber-700">La guía está aprobada, pero no se pudo poner el sello en este PDF.</p>}
            {url && <iframe src={url} title={`PDF de la guía ${guia}`} className="h-[75vh] w-full border-0" />}
        </ModalBase>
    );
}
