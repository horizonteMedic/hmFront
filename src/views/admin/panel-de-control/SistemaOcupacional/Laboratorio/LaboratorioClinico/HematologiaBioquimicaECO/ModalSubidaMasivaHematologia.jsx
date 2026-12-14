import { useMemo, useState } from "react";
import Modal from "react-modal";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Swal from "sweetalert2";
import { faBroom, faCheck, faFileExcel, faFolderOpen, faSave, faSpinner, faTimes, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { getToday } from "../../../../../../utils/helpers";
import { FiltrarExcels, LeerArchivosHematologia, marcarRepetidos, RegistrarHematologiaMasivo } from "./controllerSubidaMasivaHematologia";

Modal.setAppElement("#root");

// Columnas de resultados de la precarga: [campo, encabezado]
const COLUMNAS_VALORES = [
  ["leucocitos", "Leucocitos"],
  ["hematies", "Hematíes"],
  ["hemoglobina", "Hemoglobina"],
  ["hematocrito", "Hematocrito"],
  ["plaquetas", "Plaquetas"],
  ["neutrofilos", "Neutr. %"],
  ["monocitos", "Mon. %"],
  ["eosinofilos", "Eos. %"],
  ["basofilos", "Baso. %"],
  ["linfocitos", "Linf. %"],
];

const CLASE_TH = "border px-2 py-2 text-left font-semibold whitespace-nowrap";
const CLASE_TD = "border px-2 py-1 whitespace-nowrap";

// Subida masiva de hematología: se eligen varios Excel del analizador, se precargan en una tabla (el "Nº serie" de cada
// uno es su N° Orden) y recién al pulsar Guardar se envían los que no tienen error.
export default function ModalSubidaMasivaHematologia({ isOpen, onRequestClose, token, usuario }) {
  const [filasLeidas, setFilasLeidas] = useState([]);
  const [fechaLab, setFechaLab] = useState(getToday);
  const [leyendo, setLeyendo] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [aviso, setAviso] = useState("");

  const filas = useMemo(() => marcarRepetidos(filasLeidas), [filasLeidas]);
  const conError = filas.filter((fila) => fila.error).length;
  const validas = filas.length - conError;
  const ocupado = leyendo || registrando;

  const limpiar = () => {
    setFilasLeidas([]);
    setAviso("");
  };

  const cerrar = () => {
    if (registrando) return;
    limpiar();
    onRequestClose();
  };

  // Sirve para la carpeta y para archivos sueltos: de lo elegido solo se leen los Excel y se avisa de lo que se ignoró.
  const handleArchivos = async (e) => {
    const elegidos = Array.from(e.target.files ?? []);
    e.target.value = ""; // permite volver a elegir lo mismo
    if (elegidos.length === 0) return;

    const { excels, ignorados } = FiltrarExcels(elegidos);
    if (excels.length === 0) {
      Swal.fire("Sin archivos Excel", "Lo seleccionado no contiene archivos Excel (.xlsx o .xls).", "info");
      return;
    }

    setLeyendo(true);
    const nuevas = await LeerArchivosHematologia(excels);
    setLeyendo(false);
    setFilasLeidas((prev) => [...prev, ...nuevas]);
    setAviso(ignorados > 0 ? `Se ignoraron ${ignorados} archivo(s) que no son Excel.` : "");
  };

  const quitarFila = (id) => setFilasLeidas((prev) => prev.filter((fila) => fila.id !== id));

  const handleGuardar = async () => {
    setRegistrando(true);
    const registrado = await RegistrarHematologiaMasivo(filas, token, usuario, fechaLab);
    setRegistrando(false);
    if (!registrado) return;

    limpiar();
    onRequestClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={cerrar}
      shouldCloseOnOverlayClick={false}
      contentLabel="Subida masiva de Hematología"
      className="outline-none"
      overlayClassName="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-lg shadow-xl w-[95vw] max-w-7xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between bg-[#233245] text-white px-4 py-3">
          <h2 className="font-bold text-lg">Subida masiva de Hematología</h2>
          <button type="button" onClick={cerrar} className="text-2xl leading-none" title="Cerrar">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <ol className="list-decimal list-inside text-sm text-gray-600 space-y-0.5">
            <li>Abra la carpeta con los archivos: se leen solo los Excel (.xlsx y .xls) y se ignora lo demás. También puede agregar archivos sueltos.</li>
            <li>El &quot;Nº serie&quot; de cada Excel se toma como su N° Orden. Revise la precarga: los archivos con error no se guardan.</li>
            <li>Pulse Guardar para registrar los resultados de los archivos correctos.</li>
          </ol>

          <div className="flex flex-wrap items-end gap-3">
            <label
              htmlFor="carpetaHematologiaMasiva"
              className={`bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded flex items-center gap-2 transition-all duration-150 ease-out hover:shadow-lg active:scale-95 ${ocupado ? "opacity-60 pointer-events-none" : "cursor-pointer"}`}
            >
              <FontAwesomeIcon icon={leyendo ? faSpinner : faFolderOpen} spin={leyendo} />
              {leyendo ? "Leyendo..." : "Abrir carpeta"}
            </label>
            {/* webkitdirectory: el navegador entrega todos los archivos de la carpeta (y subcarpetas); aquí se filtran los Excel */}
            <input id="carpetaHematologiaMasiva" type="file" webkitdirectory="" multiple className="hidden" onChange={handleArchivos} />

            <label
              htmlFor="archivosHematologiaMasiva"
              className={`bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded flex items-center gap-2 transition-all duration-150 ease-out hover:shadow-lg active:scale-95 ${ocupado ? "opacity-60 pointer-events-none" : "cursor-pointer"}`}
            >
              <FontAwesomeIcon icon={faFileExcel} />
              Agregar archivos
            </label>
            <input id="archivosHematologiaMasiva" type="file" multiple accept=".xlsx,.xls" className="hidden" onChange={handleArchivos} />

            {filas.length > 0 && (
              <button
                type="button"
                onClick={limpiar}
                disabled={ocupado}
                className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2 rounded flex items-center gap-2 transition-all duration-150 ease-out hover:shadow-lg active:scale-95 disabled:opacity-60"
              >
                <FontAwesomeIcon icon={faBroom} /> Limpiar
              </button>
            )}

            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 ml-auto">
              Fecha del examen
              <input
                type="date"
                value={fechaLab}
                onChange={(e) => setFechaLab(e.target.value)}
                disabled={registrando}
                className="border rounded px-2 py-1.5 font-normal"
              />
            </label>
          </div>

          {aviso && <p className="text-sm text-amber-700"><FontAwesomeIcon icon={faTriangleExclamation} /> {aviso}</p>}

          {filas.length > 0 && (
            <>
              <p className="text-sm">
                Archivos: <strong>{filas.length}</strong> · Correctos: <strong className="text-emerald-700">{validas}</strong> · Con error:{" "}
                <strong className={conError > 0 ? "text-red-600" : ""}>{conError}</strong>
              </p>

              <div className="rounded-lg border border-gray-300 overflow-auto max-h-[45vh]">
                <table className="w-full table-auto border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-[#233245] text-white">
                    <tr>
                      <th className={CLASE_TH}>#</th>
                      <th className={CLASE_TH}>Archivo</th>
                      <th className={CLASE_TH}>N° Orden</th>
                      {COLUMNAS_VALORES.map(([campo, encabezado]) => (
                        <th key={campo} className={CLASE_TH}>{encabezado}</th>
                      ))}
                      <th className={CLASE_TH}>Estado</th>
                      <th className={CLASE_TH}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((fila, indice) => (
                      <tr key={fila.id} className={fila.error ? "bg-red-50" : ""}>
                        <td className={CLASE_TD}>{indice + 1}</td>
                        <td className={`${CLASE_TD} max-w-[14rem] truncate`} title={fila.archivo}>{fila.archivo}</td>
                        <td className={`${CLASE_TD} font-semibold`}>{fila.norden || "-"}</td>
                        {COLUMNAS_VALORES.map(([campo]) => (
                          <td key={campo} className={`${CLASE_TD} text-right`}>{fila.valores[campo] ?? "-"}</td>
                        ))}
                        <td className="border px-2 py-1 min-w-[16rem]">
                          {fila.error ? (
                            <span className="text-red-600 font-semibold">{fila.error}</span>
                          ) : (
                            <>
                              <span className="text-emerald-700"><FontAwesomeIcon icon={faCheck} /> Correcto</span>
                              {fila.avisos.map((aviso) => (
                                <span key={aviso} className="block text-xs text-amber-700">
                                  <FontAwesomeIcon icon={faTriangleExclamation} /> {aviso}
                                </span>
                              ))}
                            </>
                          )}
                        </td>
                        <td className={`${CLASE_TD} text-center`}>
                          <button
                            type="button"
                            onClick={() => quitarFila(fila.id)}
                            disabled={registrando}
                            className="text-gray-500 hover:text-red-600 disabled:opacity-50"
                            title="Quitar de la lista"
                          >
                            <FontAwesomeIcon icon={faTimes} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-200 px-4 py-3">
          <button
            type="button"
            onClick={cerrar}
            disabled={registrando}
            className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-2 rounded transition-all duration-150 ease-out active:scale-95 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleGuardar}
            disabled={validas === 0 || ocupado}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded flex items-center gap-2 transition-all duration-150 ease-out hover:shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FontAwesomeIcon icon={registrando ? faSpinner : faSave} spin={registrando} />
            {validas > 0 ? `Guardar ${validas} registro(s)` : "Guardar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
