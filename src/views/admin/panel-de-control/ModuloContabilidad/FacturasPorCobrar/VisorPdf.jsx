import { useEffect, useState } from "react";

// PDF visible dentro de la pantalla, con el zoom y desplazamiento del navegador. pdf: Blob, o null mientras carga.
export default function VisorPdf({ pdf, titulo }) {
    const [url, setUrl] = useState("");

    useEffect(() => {
        if (!pdf) return undefined;
        const creada = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
        setUrl(creada);
        return () => {
            setUrl("");
            URL.revokeObjectURL(creada);
        };
    }, [pdf]);

    if (!url) return <p className="mb-0 flex flex-1 items-center justify-center text-sm text-gray-500">Cargando PDF...</p>;
    return (
        <>
            <iframe key={url} src={`${url}#navpanes=0&view=FitH`} title={`PDF de ${titulo}`} className="min-h-0 w-full flex-1 animate-aparecer rounded border border-gray-300" />
            <a href={url} target="_blank" rel="noreferrer" className="mt-1 self-end text-xs text-bebe-700 underline">Abrir en otra pestaña</a>
        </>
    );
}
