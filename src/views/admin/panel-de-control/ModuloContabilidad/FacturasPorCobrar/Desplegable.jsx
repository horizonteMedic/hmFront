import { useEffect, useState } from "react";

const DURACION = 300; // la misma que duration-300

// Despliega y pliega su contenido con una animación de altura. Plegado, el contenido no existe en la página.
export default function Desplegable({ abierto, children }) {
    const [montado, setMontado] = useState(abierto);
    const [extendido, setExtendido] = useState(false);
    const [quieto, setQuieto] = useState(false); // terminó de abrirse: ya no recorta las listas que sobresalen

    useEffect(() => {
        setQuieto(false);
        if (abierto) setMontado(true);
        // Primero se dibuja plegado; si no, no habría desde dónde animar
        const inicio = setTimeout(() => setExtendido(abierto), 20);
        const fin = setTimeout(() => (abierto ? setQuieto(true) : setMontado(false)), DURACION + 40);
        return () => {
            clearTimeout(inicio);
            clearTimeout(fin);
        };
    }, [abierto]);

    if (!montado) return null;
    return (
        <div className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${extendido ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"} ${abierto ? "" : "pointer-events-none"}`}>
            <div className={`min-h-0 min-w-0 ${quieto ? "" : "overflow-hidden"}`}>{children}</div>
        </div>
    );
}
