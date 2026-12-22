import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faStar } from "@fortawesome/free-solid-svg-icons";

// Cambia entre el buscador y los favoritos.
export default function PestanasTarifario({ vista, onCambiar, totalFavoritos }) {
    const pestanas = [
        { id: "buscar", label: "Buscar", icon: faMagnifyingGlass },
        { id: "favoritos", label: `Favoritos (${totalFavoritos})`, icon: faStar },
    ];
    return (
        <div className="flex gap-1 border-b border-gray-200">
            {pestanas.map((pestana) => (
                <button
                    key={pestana.id}
                    type="button"
                    onClick={() => onCambiar(pestana.id)}
                    aria-pressed={vista === pestana.id}
                    className={`-mb-px border-b-4 px-4 py-2.5 text-[13px] font-semibold ${vista === pestana.id ? "border-primario text-primario" : "border-transparent text-gray-500 hover:text-primario"}`}
                >
                    <FontAwesomeIcon icon={pestana.icon} className="mr-2" />
                    {pestana.label}
                </button>
            ))}
        </div>
    );
}
