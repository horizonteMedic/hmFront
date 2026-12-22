import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStar } from "@fortawesome/free-solid-svg-icons";

export const soles = (valor) => (typeof valor === "number" ? `S/ ${valor.toFixed(2)}` : "—");

// Tabla de análisis con la estrella de favorito. `columnas`: [{ titulo, valor: (fila) => texto, className }].
export default function TablaTarifas({ filas, columnas, favoritos, vacio = "No se encontraron análisis." }) {
    if (!filas.length) return <p className="py-8 text-center text-[12px] text-gray-500">{vacio}</p>;

    return (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-[12px]">
                <thead className="bg-primario text-left text-white">
                    <tr>
                        <th className="w-12 px-3 py-2.5"><span className="sr-only">Favorito</span></th>
                        <th className="px-3.5 py-2.5">Código</th>
                        <th className="px-3.5 py-2.5">Análisis</th>
                        {columnas.map((columna) => (
                            <th key={columna.titulo} className="whitespace-nowrap px-3.5 py-2.5 text-right">{columna.titulo}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {filas.map((fila) => {
                        const marcado = favoritos.esFavorito(fila.codigo);
                        const accion = marcado ? "Quitar de favoritos" : "Agregar a favoritos";
                        return (
                            <tr key={fila.codigo} className="border-t border-gray-100 even:bg-gray-50 hover:bg-amber-50">
                                <td className="px-3 py-2.5 text-center text-[14px]">
                                    <button type="button" onClick={() => favoritos.alternar(fila)} aria-pressed={marcado} aria-label={`${accion}: ${fila.analisis}`} title={accion}>
                                        <FontAwesomeIcon icon={faStar} className={marcado ? "text-amber-400" : "text-gray-300 hover:text-amber-300"} />
                                    </button>
                                </td>
                                <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-gray-600">{fila.codigo}</td>
                                <td className="px-3.5 py-2.5">{fila.analisis}</td>
                                {columnas.map((columna) => (
                                    <td key={columna.titulo} className={`whitespace-nowrap px-3.5 py-2.5 text-right ${columna.className ?? ""}`}>{columna.valor(fila)}</td>
                                ))}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
