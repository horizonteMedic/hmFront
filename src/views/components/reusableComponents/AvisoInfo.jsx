// Franja azul con un aviso informativo (no es un error). No muestra nada si `mensaje` viene vacío.
export default function AvisoInfo({ mensaje, className = "mb-3" }) {
    if (!mensaje) return null;

    return (
        <div className={`p-3 rounded border border-blue-300 bg-blue-50 text-blue-800 ${className}`}>
            {mensaje}
        </div>
    );
}
