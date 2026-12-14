import Swal from "sweetalert2";
import { SubmitData } from "../../../../../../utils/apiHelpers.js";
import { LoadingDefault } from "../../../../../../utils/functionUtils.js";
import { ErrorArchivoExcel, escapar, leerExcelHematologia } from "./importarExcelHematologia";

const registrarMasivoUrl = "/api/v01/ct/laboratorio/hematologia/masivo";

// El N° Orden viaja como entero de 32 bits.
const NORDEN_MAXIMO = 2147483647;

// Campo del formulario -> clave del body del endpoint masivo. Vsg, abastonados y segmentados no los entrega el
// equipo, así que no se envían.
const CLAVES_BODY = {
  hemoglobina: "txtHemoglobina",
  hematocrito: "txtHematocrito",
  leucocitos: "txtLeucocitosHematologia",
  hematies: "txtHematiesHematologia",
  plaquetas: "txtPlaquetas",
  neutrofilos: "txtNeutrofilos",
  monocitos: "txtMonocitosHematologia",
  eosinofilos: "txtEosinofilosHematologia",
  basofilos: "txtBasofilosHematologia",
  linfocitos: "txtLinfocitosHematologia",
};

let contadorFilas = 0;

// El "Nº serie" del Excel es el N° Orden: se valida que sea un entero válido y se le quitan los ceros a la izquierda.
const aNorden = (serie) => {
  const texto = String(serie ?? "").trim().replace(/^0+(?=\d)/, "");
  if (texto === "") return { error: 'El Excel no trae "Nº serie" (N° Orden).' };
  if (!/^\d+$/.test(texto) || Number(texto) < 1 || Number(texto) > NORDEN_MAXIMO) {
    return { error: `El Nº serie "${String(serie).trim()}" no es un N° Orden válido.` };
  }
  return { norden: texto };
};

// Lee un Excel y lo convierte en una fila de la precarga. Nunca lanza: un archivo malo queda como fila con `errorLectura`.
const leerArchivo = async (archivo) => {
  const fila = { id: ++contadorFilas, archivo: archivo.name, norden: "", valores: {}, avisos: [], errorLectura: "" };
  try {
    const resultado = await leerExcelHematologia(archivo);
    const { norden, error } = aNorden(resultado.serie);

    fila.norden = norden ?? "";
    fila.valores = resultado.valores;
    fila.avisos = [...resultado.advertencias];
    if (resultado.faltantes.length) fila.avisos.push(`No trae: ${resultado.faltantes.join(", ")}.`);

    if (error) fila.errorLectura = error;
    else if (resultado.invalidos.length) fila.errorLectura = `Valores no válidos: ${resultado.invalidos.join(", ")}.`;
  } catch (error) {
    if (!(error instanceof ErrorArchivoExcel)) console.error("Error al leer el Excel:", error);
    fila.errorLectura = error instanceof ErrorArchivoExcel ? error.message : "No se pudo leer el archivo.";
  }
  return fila;
};

export const LeerArchivosHematologia = (archivos) => Promise.all(Array.from(archivos).map(leerArchivo));

const ruta = (archivo) => archivo.webkitRelativePath || archivo.name;

/**
 * De todos los archivos de una carpeta se queda con los Excel (.xlsx / .xls) y los ordena por ruta con los números
 * en orden natural (1, 2, 10 y no 1, 10, 2). Los archivos temporales de Excel ("~$...") no cuentan como Excel.
 * @returns {{ excels: File[], ignorados: number }}
 */
export const FiltrarExcels = (archivos) => {
  const todos = Array.from(archivos);
  const excels = todos
    .filter((archivo) => /\.xlsx?$/i.test(archivo.name) && !archivo.name.startsWith("~$"))
    .sort((a, b) => ruta(a).localeCompare(ruta(b), "es", { numeric: true }));
  return { excels, ignorados: todos.length - excels.length };
};

// Calcula el `error` final de cada fila: el de lectura, o "N° Orden repetido" si otra fila (válida) trae el mismo.
// Se recalcula cada vez que cambia la lista (al agregar o quitar archivos).
export const marcarRepetidos = (filas) => {
  const veces = new Map();
  filas.forEach((fila) => {
    if (!fila.errorLectura) veces.set(fila.norden, (veces.get(fila.norden) ?? 0) + 1);
  });
  return filas.map((fila) => ({
    ...fila,
    error: fila.errorLectura || (veces.get(fila.norden) > 1 ? `N° Orden ${fila.norden} repetido en otro archivo.` : ""),
  }));
};

const construirCuerpo = (filas, usuario, fechaLab) =>
  filas.map((fila) => ({
    norden: Number(fila.norden),
    fechaLab,
    userRegistro: usuario,
    ...Object.fromEntries(Object.entries(CLAVES_BODY).filter(([campo]) => campo in fila.valores).map(([campo, clave]) => [clave, fila.valores[campo]])),
  }));

// Una línea legible por cada registro que el backend no pudo procesar (la forma exacta del elemento puede variar).
const textoFallido = (fallido) => {
  if (typeof fallido === "string") return fallido;
  const orden = fallido?.norden != null ? `N° Orden ${fallido.norden}` : "";
  const motivo = fallido?.mensaje ?? fallido?.error ?? fallido?.motivo ?? "";
  return [orden, motivo].filter(Boolean).join(": ") || JSON.stringify(fallido);
};

/**
 * Respuesta del endpoint: { totalRecibidos, procesadosConExito, creados, actualizados, totalFallidos, mensajeGeneral,
 * registrosFallidos[] }. Muestra el resumen; devuelve true solo si no falló ningún registro (si falló alguno, la lista
 * queda en el modal para poder revisarla; reenviar los que sí se procesaron solo los actualiza con los mismos valores).
 */
const mostrarResultado = async (res, enviados) => {
  const fallidos = Array.isArray(res?.registrosFallidos) ? res.registrosFallidos : [];
  const totalFallidos = Number(res?.totalFallidos ?? fallidos.length);
  const recibidos = res?.totalRecibidos ?? enviados;
  const procesados = res?.procesadosConExito ?? enviados - totalFallidos;

  const resumen = `<p style="margin:0 0 6px;"><b>${escapar(procesados)}</b> de <b>${escapar(recibidos)}</b> registros procesados.</p>
    <p style="margin:0 0 6px;">Creados: <b>${escapar(res?.creados ?? "-")}</b> · Actualizados: <b>${escapar(res?.actualizados ?? "-")}</b></p>`;

  if (totalFallidos === 0) {
    await Swal.fire({ icon: "success", title: "Subida masiva completada", html: resumen });
    return true;
  }

  const lista = fallidos.map((f) => `<li>${escapar(textoFallido(f))}</li>`).join("");
  await Swal.fire({
    icon: "warning",
    title: "Subida masiva con errores",
    html: `${resumen}<p style="margin:0 0 4px;color:#b91c1c;"><b>${escapar(totalFallidos)}</b> registro(s) fallaron:</p>
      <ul style="text-align:left;max-height:180px;overflow:auto;font-size:0.9em;">${lista}</ul>`,
  });
  return false;
};

/**
 * Envía al backend las filas sin error. Devuelve true si se registraron (y ya avisó al usuario), false si falló.
 * SubmitData devuelve el JSON si el HTTP es 2xx y el Response sin parsear si no.
 */
export const RegistrarHematologiaMasivo = async (filas, token, usuario, fechaLab) => {
  const validas = filas.filter((fila) => !fila.error);
  if (validas.length === 0) return false;
  if (!fechaLab) {
    Swal.fire("Atención", "Seleccione la fecha del examen.", "warning");
    return false;
  }

  LoadingDefault("Registrando Datos");
  try {
    const res = await SubmitData(construirCuerpo(validas, usuario, fechaLab), registrarMasivoUrl, token);
    if (res instanceof Response || res?.error || Number(res?.codigo) >= 400) {
      const detalle = res instanceof Response ? `(HTTP ${res.status})` : (res?.mensaje ?? "");
      throw new Error(`El servidor rechazó el registro ${detalle}`.trim());
    }
    Swal.close();
    return await mostrarResultado(res, validas.length);
  } catch (error) {
    console.error(error);
    Swal.close();
    Swal.fire("Error", "No se pudo registrar la subida masiva. Verifique los datos e intente nuevamente.", "error");
    return false;
  }
};
