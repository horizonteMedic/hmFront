import { useCallback, useState } from "react";
import { useAuthStore } from "../../../../../store/auth";
import BuscadorTexto from "../../ModuloSalud/components/BuscadorTexto";
import Paginacion from "../../ModuloSalud/components/Paginacion";
import { buscarTarifas, obtenerRangos } from "../../../../components/tarifarioSynlab/apiTarifario";
import { useConsulta, useFavoritos, useValorDiferido } from "../../../../components/tarifarioSynlab/hooks";
import TablaTarifas, { soles } from "../../../../components/tarifarioSynlab/TablaTarifas";
import PestanasTarifario from "../../../../components/tarifarioSynlab/PestanasTarifario";

const CAMPO = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 font-normal focus:border-primario focus:outline-none";
const ETIQUETA = "flex flex-col text-[12px] font-semibold text-gray-700";
const SELECTOR = "rounded-lg border border-gray-300 bg-white px-3 py-2.5 font-normal focus:border-primario focus:outline-none";

const FILTROS_INICIALES = { texto: "", tipoPrecio: "FINAL", precioMin: "", precioMax: "" };

const COLUMNAS = [
    { titulo: "Precio laboratorio", valor: (t) => soles(t.precioReal) },
    { titulo: "% sobreprecio", valor: (t) => (typeof t.porcentajeSobreprecio === "number" ? `${t.porcentajeSobreprecio}%` : "—") },
    { titulo: "Sobreprecio", valor: (t) => soles(t.sobreprecio) },
    { titulo: "Precio final", valor: (t) => soles(t.precioFinal), className: "font-bold text-primario" },
];

const describirRango = ({ precioDesde, precioHasta, porcentaje }) =>
    `${precioHasta === null ? `Desde ${soles(precioDesde)}` : `${soles(precioDesde)} a ${soles(precioHasta)}`}: +${porcentaje}%`;

export default function TarifarioSynlab() {
    const token = useAuthStore((state) => state.token);
    const favoritos = useFavoritos();

    const [vista, setVista] = useState("buscar");
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    const [orden, setOrden] = useState(""); // "" = el orden por defecto del backend
    const [tamano, setTamano] = useState(20);
    const [pagina, setPagina] = useState(1);

    const cambiar = (campo, valor) => {
        setFiltros((previos) => ({ ...previos, [campo]: valor }));
        setPagina(1);
    };
    const deInput = (campo) => (e) => cambiar(campo, e.target.value);
    const limpiar = () => {
        setFiltros(FILTROS_INICIALES);
        setPagina(1);
    };

    const diferidos = useValorDiferido(filtros);
    const rangoInvalido = diferidos.precioMin !== "" && diferidos.precioMax !== "" && Number(diferidos.precioMin) > Number(diferidos.precioMax);

    const consultar = useCallback(() => buscarTarifas({ ...diferidos, orden, tamano, pagina }, token), [diferidos, orden, tamano, pagina, token]);
    const busqueda = useConsulta(rangoInvalido ? null : consultar);

    const consultarRangos = useCallback(() => obtenerRangos(token), [token]);
    const rangos = useConsulta(consultarRangos);

    const { datos, cargando, error } = busqueda;
    const paginacion = datos && {
        pagina: datos.pagina,
        totalPaginas: Math.max(datos.totalPaginas, 1),
        total: datos.total,
        desde: (datos.pagina - 1) * datos.tamano + 1,
        hasta: Math.min(datos.pagina * datos.tamano, datos.total),
        irA: setPagina,
    };

    return (
        <div className="mx-auto flex w-full max-w-[95%] flex-col gap-4">
            <div className="flex flex-wrap items-center justify-center gap-3 text-[13px] font-semibold text-primario">
                {rangos.datos?.map((rango) => (
                    <span key={rango.orden} className="rounded-full bg-primarioClaro px-5 py-2">{describirRango(rango)}</span>
                ))}
            </div>

            {favoritos.error && <p role="alert" className="text-[12px] text-red-600">{favoritos.error}</p>}

            <PestanasTarifario vista={vista} onCambiar={setVista} totalFavoritos={favoritos.favoritos.length} />

            {vista === "buscar" ? (
                <>
                    <div className="grid gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                        <BuscadorTexto value={filtros.texto} onChange={(texto) => cambiar("texto", texto)} placeholder="Buscar por nombre o código" className="text-[13px] sm:col-span-2 lg:col-span-4 [&_input]:py-2.5 [&_input]:pl-11 [&_svg]:left-4" />
                        <label className={ETIQUETA}>
                            Filtrar precio por
                            <select value={filtros.tipoPrecio} onChange={deInput("tipoPrecio")} className={CAMPO}>
                                <option value="FINAL">Precio final</option>
                                <option value="REAL">Precio laboratorio</option>
                                <option value="SOBREPRECIO">Sobreprecio</option>
                            </select>
                        </label>
                        <label className={ETIQUETA}>
                            Precio mínimo
                            <input type="number" min="0" step="0.01" value={filtros.precioMin} onChange={deInput("precioMin")} className={CAMPO} />
                        </label>
                        <label className={ETIQUETA}>
                            Precio máximo
                            <input type="number" min="0" step="0.01" value={filtros.precioMax} onChange={deInput("precioMax")} className={CAMPO} />
                        </label>
                        <button type="button" onClick={limpiar} className="self-end justify-self-start py-2.5 text-[12px] font-semibold text-primario underline">
                            Limpiar filtros
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-6 text-[12px] font-semibold text-gray-700">
                        <label className="flex items-center gap-2">
                            Ordenar por
                            <select value={orden} onChange={(e) => { setOrden(e.target.value); setPagina(1); }} className={SELECTOR}>
                                <option value="">{filtros.texto.trim() ? "Relevancia" : "Nombre"}</option>
                                {filtros.texto.trim() && <option value="NOMBRE">Nombre</option>}
                                <option value="CODIGO">Código</option>
                                <option value="PRECIO_ASC">Precio: menor a mayor</option>
                                <option value="PRECIO_DESC">Precio: mayor a menor</option>
                            </select>
                        </label>
                        <label className="flex items-center gap-2">
                            Resultados por página
                            <select value={tamano} onChange={(e) => { setTamano(Number(e.target.value)); setPagina(1); }} className={SELECTOR}>
                                {[20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                        </label>
                    </div>

                    {rangoInvalido ? (
                        <p role="alert" className="text-[12px] text-red-600">El precio mínimo no puede ser mayor que el máximo.</p>
                    ) : error ? (
                        <p role="alert" className="text-[12px] text-red-600">{error}</p>
                    ) : !datos ? (
                        <p className="py-8 text-center text-[12px] text-gray-500">Cargando tarifario...</p>
                    ) : (
                        <div className={`flex flex-col gap-3 ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
                            {datos.busquedaAmpliada && datos.mensaje && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800">{datos.mensaje}</p>}
                            <TablaTarifas filas={datos.items} columnas={COLUMNAS} favoritos={favoritos} />
                            <Paginacion paginacion={paginacion} etiqueta="análisis" grande />
                        </div>
                    )}
                </>
            ) : (
                <TablaTarifas
                    filas={favoritos.favoritos}
                    columnas={COLUMNAS}
                    favoritos={favoritos}
                    vacio={favoritos.cargando ? "Cargando favoritos..." : "Aún no tiene favoritos. Márquelos con la estrella en el buscador."}
                />
            )}
        </div>
    );
}
