import { useEffect, useState } from "react";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { etiquetaTipoPago } from "../pagos";
import { obtenerPdfFactura } from "./controllerFacturas";
import { formatoFecha, formatoMonto } from "./facturas";
import ResumenFactura from "./ResumenFactura";
import VisorPdf from "./VisorPdf";

const detallePago = ({ fechaPago, tipoPago, banco, numeroOperacion }) =>
    [`Pagada el ${formatoFecha(fechaPago)}`, etiquetaTipoPago(tipoPago), banco, numeroOperacion && `Op. ${numeroOperacion}`].filter(Boolean).join(" · ");

export default function ModalVerFactura({ factura, token, onClose }) {
    const [pdf, setPdf] = useState(null);
    const [error, setError] = useState("");
    const { id } = factura;

    useEffect(() => {
        let vigente = true;
        obtenerPdfFactura(id, token)
            .then((blob) => vigente && setPdf(blob))
            .catch((e) => vigente && setError(e.message));
        return () => { vigente = false; };
    }, [id, token]);

    return (
        <ModalBase title={`Factura ${factura.numero}`} onClose={onClose} maxWidth="max-w-[1500px]">
            <div className="flex flex-col gap-5 lg:flex-row">
                <div className="min-w-0 flex-1">
                    <ResumenFactura factura={factura} />
                    <h3 className="mb-2 mt-4 text-sm font-semibold text-slate-600">{factura.cuotas.length > 1 ? "Cuotas" : "Pago"}</h3>
                    <ul className="m-0 list-none divide-y rounded border p-0 text-sm">
                        {factura.cuotas.map((cuota) => (
                            <li key={cuota.numero} className="flex flex-wrap items-center gap-x-4 px-3 py-2">
                                {factura.cuotas.length > 1 && <span>Cuota {cuota.numero}</span>}
                                <strong>{formatoMonto(cuota.monto, factura.moneda)}</strong>
                                <span>Vence {formatoFecha(cuota.fechaVencimiento)}</span>
                                <span className={`ml-auto ${cuota.pago ? "text-emerald-700" : "text-gray-600"}`}>{cuota.pago ? detallePago(cuota.pago) : "Pendiente"}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <aside aria-label="PDF de la factura" className="flex h-[72vh] flex-col max-lg:w-full lg:w-[48%]">
                    {error ? <p role="alert" className="mb-0 text-sm text-red-600">{error}</p> : <VisorPdf pdf={pdf} titulo={factura.numero} />}
                </aside>
            </div>
        </ModalBase>
    );
}
