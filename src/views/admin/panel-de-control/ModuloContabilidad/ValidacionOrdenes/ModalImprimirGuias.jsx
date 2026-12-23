import { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint, faSpinner } from "@fortawesome/free-solid-svg-icons";
import ModalBase from "../../ModuloSalud/components/ModalBase";
import { obtenerPdfGuia } from "../controllerContabilidad";
import { sellarPdf } from "./sellarPdf";

const DESCARGAS_SIMULTANEAS = 3;
// Sin display:none, porque así el navegador no carga el PDF
const OCULTO = { position: "fixed", left: 0, bottom: 0, width: 0, height: 0, border: 0, visibility: "hidden" };

// Une en un solo PDF las guías aprobadas, cada una con su sello, y abre directo la ventana de impresión.
// guias: [{ guia, laboratorio, fechaAprobacion, fechaGuia }]; no debe cambiar mientras el modal está abierto.
// sinPdf: números de las guías aprobadas que no tienen PDF; solo se avisa que quedaron fuera.
export default function ModalImprimirGuias({ guias, sinPdf, token, onClose }) {
    const [listas, setListas] = useState(0);
    const [omitidas, setOmitidas] = useState([]); // [{ guia, motivo }]
    const [url, setUrl] = useState("");
    const [error, setError] = useState("");
    const [enviado, setEnviado] = useState(false); // ya se abrió la ventana de impresión
    const visor = useRef(null);

    useEffect(() => {
        let vigente = true;
        let creada = "";
        setListas(0);
        setOmitidas([]);
        setUrl("");
        setError("");
        setEnviado(false);

        const preparar = async ({ guia, laboratorio, fechaAprobacion, fechaGuia }) => {
            const original = await obtenerPdfGuia({ laboratorio, guia }, token);
            try {
                const sellado = await sellarPdf(original, { numeroGuia: guia, fechaAprobacion, fechaGuia, proveedor: laboratorio });
                return await PDFDocument.load(await sellado.arrayBuffer());
            } catch (e) {
                console.error(`No se pudo sellar la guía ${guia}:`, e);
                throw new Error("No se pudo poner el sello en este PDF.");
            }
        };

        const generar = async () => {
            const resultados = []; // en el mismo orden que `guias`
            const cola = guias.map((datos, i) => [datos, i]);
            const procesar = async () => {
                for (let tarea = cola.shift(); tarea && vigente; tarea = cola.shift()) {
                    const [datos, i] = tarea;
                    try {
                        resultados[i] = { pdf: await preparar(datos) };
                    } catch (e) {
                        resultados[i] = { guia: datos.guia, motivo: e.message };
                    }
                    if (vigente) setListas((previas) => previas + 1);
                }
            };
            await Promise.all(Array.from({ length: DESCARGAS_SIMULTANEAS }, procesar));
            if (!vigente) return;

            setOmitidas(resultados.filter((resultado) => !resultado.pdf));
            const conPdf = resultados.filter((resultado) => resultado.pdf);
            if (!conPdf.length) {
                setError("Ninguna de las guías aprobadas se pudo preparar para imprimir.");
                return;
            }
            const unido = await PDFDocument.create();
            for (const { pdf } of conPdf) {
                const paginas = await unido.copyPages(pdf, pdf.getPageIndices());
                paginas.forEach((pagina) => unido.addPage(pagina));
            }
            const bytes = await unido.save();
            if (!vigente) return;
            creada = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
            setUrl(creada);
        };
        generar().catch((e) => {
            console.error("No se pudo unir los PDF:", e);
            if (vigente) setError("No se pudo generar el PDF para imprimir.");
        });

        return () => {
            vigente = false;
            if (creada) URL.revokeObjectURL(creada);
        };
    }, [guias, token]);

    const noIncluidas = [...sinPdf.map((guia) => ({ guia, motivo: "No tiene PDF." })), ...omitidas];

    const imprimir = () => {
        try {
            visor.current.contentWindow.focus();
            visor.current.contentWindow.print();
        } catch (e) {
            console.error("No se pudo abrir la impresión:", e);
            setError("No se pudo abrir la ventana de impresión.");
        }
        setEnviado(true);
    };

    // El visor sigue montado (oculto) después de imprimir: quitarlo cancelaría la impresión
    const documento = url && <iframe ref={visor} src={url} onLoad={imprimir} title="PDF de las guías aprobadas" style={OCULTO} />;

    // Todo salió bien: no hay nada que avisar
    if (enviado && !error && !noIncluidas.length) return documento;

    const generando = !error && !enviado;

    return (
        <>
            {documento}
            <ModalBase
                title={generando ? "Generando impresión" : "Imprimir guías aprobadas"}
                onClose={onClose}
                footer={!generando && url && (
                    <button type="button" onClick={imprimir} className="flex items-center gap-2 rounded bg-primario px-4 py-2 text-sm font-semibold text-white">
                        <FontAwesomeIcon icon={faPrint} /> Volver a imprimir
                    </button>
                )}
            >
                {generando && (
                    <div aria-live="polite" className="flex flex-col items-center gap-3 py-6 text-center">
                        <FontAwesomeIcon icon={faSpinner} spin className="text-3xl text-bebe-500" />
                        <p className="mb-0 font-semibold text-slate-700">Generando el PDF con los sellos...</p>
                        <p className="mb-0 text-sm text-gray-500">{listas} de {guias.length} guías listas</p>
                    </div>
                )}
                {error && <p role="alert" className="mb-0 py-4 text-center text-red-600">{error}</p>}
                {!generando && noIncluidas.length > 0 && (
                    <div role="alert" className="max-h-60 overflow-y-auto rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                        <strong>{noIncluidas.length} de {guias.length + sinPdf.length} guías no se incluyeron:</strong>
                        <ul className="mb-0 mt-1 list-none p-0">
                            {noIncluidas.map(({ guia, motivo }) => <li key={guia}>{guia}: {motivo}</li>)}
                        </ul>
                    </div>
                )}
            </ModalBase>
        </>
    );
}
