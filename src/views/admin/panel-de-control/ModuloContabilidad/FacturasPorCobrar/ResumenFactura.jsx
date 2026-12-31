import { hoyISO } from "../fechas";
import { COLORES_SITUACION, TIPOS_CLIENTE, cuotasPendientes, formatoFecha, formatoMonto, saldoDe, situacionDe } from "./facturas";

function Destacado({ titulo, valor, detalle, color }) {
    return (
        <div className={`rounded-lg px-4 py-3 ${color}`}>
            <span className="block text-sm">{titulo}</span>
            <strong className="block text-3xl leading-tight">{valor}</strong>
            {detalle && <span className="block text-sm">{detalle}</span>}
        </div>
    );
}

// Lo esencial de una factura guardada: quién debe, cuánto y cuándo vence; el resto, en segundo plano
export default function ResumenFactura({ factura }) {
    const { moneda } = factura;
    const [proxima] = cuotasPendientes(factura);
    const { clave, texto } = situacionDe(factura, hoyISO());
    const tipo = TIPOS_CLIENTE.find((t) => t.value === factura.tipoCliente)?.label;

    const secundarios = [
        ["Subtotal", factura.subTotal],
        ["IGV", factura.igv],
        ["Total", factura.total],
        [`Detracción${factura.porcentajeDetraccion ? ` (${factura.porcentajeDetraccion}%)` : ""}`, factura.montoDetraccion],
    ].filter(([, monto]) => monto !== null && monto !== undefined).map(([titulo, monto]) => [titulo, formatoMonto(monto, moneda)]);

    return (
        <div className="flex flex-col gap-3">
            <div>
                <strong className="block text-xl leading-tight text-slate-800">{factura.razonSocial}</strong>
                <span className="text-sm text-gray-600">{[factura.numero, tipo, `RUC ${factura.rucCliente}`].filter(Boolean).join(" · ")}</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
                <Destacado titulo={proxima ? "Por cobrar" : "Cobrado"} valor={formatoMonto(proxima ? saldoDe(factura) : factura.neto, moneda)} color={proxima ? "bg-bebe-100 text-bebe-900" : COLORES_SITUACION.PAGADA} />
                <Destacado
                    titulo={proxima ? (factura.cuotas.length > 1 ? "Próximo vencimiento" : "Vencimiento") : "Estado"}
                    valor={proxima ? formatoFecha(proxima.fechaVencimiento) : texto}
                    detalle={proxima && texto}
                    color={COLORES_SITUACION[clave]}
                />
            </div>

            <dl className="mb-0 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                {[["Emisión", formatoFecha(factura.fechaEmision)], ...secundarios].map(([titulo, valor]) => (
                    <div key={titulo}>
                        <dt className="font-normal text-gray-500">{titulo}</dt>
                        <dd className="mb-0 text-slate-800">{valor}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
