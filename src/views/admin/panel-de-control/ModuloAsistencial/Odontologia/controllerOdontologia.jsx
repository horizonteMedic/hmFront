import { formatearTicketAsistencial } from "../../../../utils/ticketAsistencial";
import Swal from "sweetalert2";
import { getFetch } from "../../getFetch/getFetch";
import { SubmitData } from "./model";
import { sellarAuditoria } from "../../../../utils/auditoriaUtils";
import { actualizarRegistro, validarSede } from "../../../../utils/registroOcupacionalUtils";
import { CLAVES_HALLAZGOS, contadoresParaRegistrar, labelParaLeer, valorParaRegistrar } from "./estadosOdontograma";
import { getFetch as getFetchAsistencial } from "../../../../utils/apiHelpers";
import { LoadingDefault, MostrarOpcionesImpresion, RegistrarServicioAsistencialDefault } from "../../../../utils/functionUtils";
import { hayRegistro, obtenerDigitalizacionMedico, obtenerDigitalizacionPaciente } from "../../../../utils/registroAsistencialUtils";
import { convertirGenero } from "../../../../utils/helpers";
import { esArenaDe } from "../Asistencial/ComplementosLaArena/controllerComplementos";
import { formFromTicketInfo } from "../Asistencial/DescansoMedico/controllerDescansoMedico";
import { GuardarReceta, ImprimirRecetaPorTicket, ObtenerRecetas, formFromRecetas, hayReceta, validarReceta } from "../Asistencial/Receta/controllerReceta";

//===============Zona Modificación===============
// nameService del examen (también lo usa Auditoría de Protocolos para abrir el reporte)
export const TABLA_ODONTOLOGIA = "odontograma";

const obtenerReporteUrl = "/api/v01/ct/odontograma/obtenerReporteOdontograma";
const obtenerReporteUrlLo =
  "/api/v01/ct/odontograma/obtenerReporteOdontogramaLo";
const registrarUrl = "/api/v01/ct/odontograma/registrarActualizarOdontograma";
// Odontograma asistencial (por N° de Ticket): POST /api/odontogramas-asistencial?usuario=... (alta o edición) y
// GET /api/odontogramas-asistencial/ticket/{numeroTicket}.
const registrarAsistencialUrl = "/api/odontogramas-asistencial";
const odontogramaTicketUrl = "/api/odontogramas-asistencial/ticket";
const registrarUrlLo =
  "/api/v01/ct/odontograma/registrarActualizarOdontogramaLo";

const reporteConsultaUrl =
  "/api/v01/ct/odontograma/obtenerReporteOdontogramaFechas";

const obtenerListaNordenUrl = "/api/v01/ct/odontograma/obtenerOdontogramaAnteriorPorNorden";
const obtenerInfoPacienteUrl = "/api/v01/ct/infoPersonalPaciente/busquedaPorFiltros";

export const GetInfoServicio = (
  nro,
  tabla,
  set,
  token,
  onFinish = () => { }
) => {
  getFetch(`${obtenerReporteUrl}?nOrden=${nro}&nameService=${tabla}`, token)
    .then((res) => {
      if (res.norden) {
        console.log(res);
        set((prev) => ({
          ...prev,
          ...res,

          codOd: res.codOd,
          fechaExam: res.fechaOd,
          edad: res.edad + " años",

          d1: labelParaLeer(res.lbl18),
          d2: labelParaLeer(res.lbl17),
          d3: labelParaLeer(res.lbl16),
          d4: labelParaLeer(res.lbl15),
          d5: labelParaLeer(res.lbl14),
          d6: labelParaLeer(res.lbl13),
          d7: labelParaLeer(res.lbl12),
          d8: labelParaLeer(res.lbl11),

          d9: labelParaLeer(res.lbl21),
          d10: labelParaLeer(res.lbl22),
          d11: labelParaLeer(res.lbl23),
          d12: labelParaLeer(res.lbl24),
          d13: labelParaLeer(res.lbl25),
          d14: labelParaLeer(res.lbl26),
          d15: labelParaLeer(res.lbl27),
          d16: labelParaLeer(res.lbl28),

          d17: labelParaLeer(res.lbl48),
          d18: labelParaLeer(res.lbl47),
          d19: labelParaLeer(res.lbl46),
          d20: labelParaLeer(res.lbl45),
          d21: labelParaLeer(res.lbl44),
          d22: labelParaLeer(res.lbl43),
          d23: labelParaLeer(res.lbl42),
          d24: labelParaLeer(res.lbl41),

          d25: labelParaLeer(res.lbl31),
          d26: labelParaLeer(res.lbl32),
          d27: labelParaLeer(res.lbl33),
          d28: labelParaLeer(res.lbl34),
          d29: labelParaLeer(res.lbl35),
          d30: labelParaLeer(res.lbl36),
          d31: labelParaLeer(res.lbl37),
          d32: labelParaLeer(res.lbl38),

          observaciones: res.txtObservaciones || "",
          observacionesCie10: res.observacionesCie10 || "",
          noPasoExamen: res?.txtObservaciones?.includes(
            "NO PASO EXAMEN ODONTOLOGICO"
          ),
          user_medicoFirma: res.usuarioFirma ? res.usuarioFirma : prev.user_medicoFirma,

          // Auditoría REAL (obtenerReporte). Se guarda CRUDA (la vista la formatea: UTC -> local).
          // OdontogramaReporteDTO aún no devuelve estos campos: mientras tanto quedan vacíos.
          fechaRegistro: res.fechaRegistro ?? "",
          userRegistro: res.userRegistro ?? "",
          fechaActualizacion: res.fechaActualizacion ?? "",
          usuarioActualizacion: res.usuarioActualizacion ?? "",
          tieneRegistro: true,
        }));
      } else {
        Swal.fire("Error", "Ocurrio un error al traer los datos", "error");
      }
    })
    .finally(() => {
      onFinish();
    });
};
export const GetInfoServicioTabla = (nro, tabla, set, token) => {
  GetInfoServicio(nro, tabla, set, token, () => {
    Swal.close();
  });
};

// ===== Mapeo: Body base =====
// Campos propios del examen (sin auditoría): el usuario que registra lo agrega sellarAuditoria.
const construirBase = (form) => ({
    codOd: form.codOd,
    norden: form.norden,
    fechaOd: form.fechaExam,
    edadOd: form.edad.replace("años", ""),
    lbl18: valorParaRegistrar(form.d1),
    lbl17: valorParaRegistrar(form.d2),
    lbl16: valorParaRegistrar(form.d3),
    lbl15: valorParaRegistrar(form.d4),
    lbl14: valorParaRegistrar(form.d5),
    lbl13: valorParaRegistrar(form.d6),
    lbl12: valorParaRegistrar(form.d7),
    lbl11: valorParaRegistrar(form.d8),

    lbl21: valorParaRegistrar(form.d9),
    lbl22: valorParaRegistrar(form.d10),
    lbl23: valorParaRegistrar(form.d11),
    lbl24: valorParaRegistrar(form.d12),
    lbl25: valorParaRegistrar(form.d13),
    lbl26: valorParaRegistrar(form.d14),
    lbl27: valorParaRegistrar(form.d15),
    lbl28: valorParaRegistrar(form.d16),

    lbl31: valorParaRegistrar(form.d25),
    lbl32: valorParaRegistrar(form.d26),
    lbl33: valorParaRegistrar(form.d27),
    lbl34: valorParaRegistrar(form.d28),
    lbl35: valorParaRegistrar(form.d29),
    lbl36: valorParaRegistrar(form.d30),
    lbl37: valorParaRegistrar(form.d31),
    lbl38: valorParaRegistrar(form.d32),

    lbl41: valorParaRegistrar(form.d24),
    lbl42: valorParaRegistrar(form.d23),
    lbl43: valorParaRegistrar(form.d22),
    lbl44: valorParaRegistrar(form.d21),
    lbl45: valorParaRegistrar(form.d20),
    lbl46: valorParaRegistrar(form.d19),
    lbl47: valorParaRegistrar(form.d18),
    lbl48: valorParaRegistrar(form.d17),

    ...contadoresParaRegistrar(form),
    txtObservaciones: form.observaciones,
    observacionesCie10: form.observacionesCie10,

    usuarioFirma: form.user_medicoFirma,
    doctorAsignado: form.nombre_medico,
});

// Body completo (creación / actualización). OdontogramaDTO usa `userRegistro` para el usuario que registra.
// El reporte (GET) aún no devuelve la fecha de registro, así que al editar, si no se conoce el creador, se
// manda el usuario en sesión (como siempre) en vez de null para no borrarlo.
const construirBody = (form, user, esActualizacion) =>
  sellarAuditoria(construirBase(form), {
    user,
    esActualizacion,
    userRegistro: form.userRegistro || user,
    fechaRegistro: form.fechaRegistro,
  });

// Este endpoint responde id 1 al registrar y 0 al actualizar.
const idsExito = [0, 1];

// ===== Búsqueda por N° de Ticket =====
// d1..d32 del formulario <-> lbl18..lbl48 del backend (d1 = 18 ... d8 = 11, d9 = 21 ... d16 = 28, d17 = 48 ... d24 = 41, d25 = 31 ... d32 = 38).
const LBL_POR_DIENTE = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];

// GET /api/odontogramas-asistencial/ticket/{numeroTicket} responde SIEMPRE con el paciente y el ticket; si el ticket
// todavía no tiene odontograma, "resultado.id" viene null y los dientes vienen vacíos (= Normal), salvo que el paciente
// tenga uno anterior: entonces viene precargado con ese (precargado = true, numeroTicketOrigen = ticket de origen). Lo
// precargado se trata como un registro NUEVO de este ticket: sin id ni auditoría y con la fecha de hoy.
const formFromOdontograma = (resultado, prev) => {
  const precargado = resultado.precargado === true;
  const paciente = resultado.paciente ?? {};
  const ticket = resultado.infoTicket ?? {};
  const edad = paciente.edad ?? ticket.pacienteEdad;

  const base = {
    pacienteId: paciente.id ?? ticket.pacienteId ?? null,
    numeroTicket: String(resultado.numeroTicket ?? ticket.numeroTicket ?? ""),
    // La Receta (compartida con las Historias Clínicas) trabaja con n_hcl como N° de ticket y solo se ofrece en tickets de La Arena.
    n_hcl: String(resultado.numeroTicket ?? ticket.numeroTicket ?? ""),
    esArena: esArenaDe(resultado),
    nombres: `${paciente.nombres ?? ticket.pacienteNombres ?? ""} ${paciente.apellidos ?? ticket.pacienteApellidos ?? ""}`.trim(),
    sexo: convertirGenero(paciente.sexo) ?? "",
    edad: edad ? `${edad} años` : "",
    empresa: ticket.empresa ?? "",
    numeroTicketOrigen: precargado ? resultado.numeroTicketOrigen ?? "" : "",
  };
  if (!resultado.id && !precargado) return base;

  // "usuarioFirma" viaja como username: EmpleadoComboBox resuelve el nombre a mostrar buscándolo entre los empleados.
  const medico = resultado.usuarioFirma
    ? { user_medicoFirma: resultado.usuarioFirma, nombre_medico: resultado.doctorAsignado || resultado.usuarioFirma }
    : { user_medicoFirma: prev.user_medicoFirma, nombre_medico: prev.nombre_medico };

  return {
    ...base,
    id: precargado ? null : resultado.id,
    ticketImprimir: precargado ? "" : String(resultado.numeroTicket ?? ""),
    ...Object.fromEntries(LBL_POR_DIENTE.map((lbl, i) => [`d${i + 1}`, labelParaLeer(resultado[`lbl${lbl}`])])),
    fechaExam: precargado ? prev.fechaExam : resultado.fechaOd ?? prev.fechaExam,
    observaciones: resultado.txtObservaciones || "",
    observacionesCie10: resultado.observacionesCie10 || "",
    procedimiento: resultado.procedimiento || "",
    tipoDiagnostico: resultado.tipoDiagnostico ?? "",
    destino: resultado.destino ?? "",
    observacionesDestino: resultado.observacionesDestino ?? "",
    // Ficha médica: los 6 hallazgos (booleanos) y las piezas con caries / ausentes (las calcula el backend)
    ...Object.fromEntries(CLAVES_HALLAZGOS.map((clave) => [clave, Boolean(resultado[clave])])),
    piezasConCaries: resultado.piezasConCaries ?? "",
    piezasAusentes: resultado.piezasAusentes ?? "",
    ...medico,
    // Registro existente: queda bloqueado hasta "Habilitar edición" (useRegistroEditable) + auditoría
    tieneRegistro: !precargado,
    userRegistro: precargado ? "" : resultado.usuarioRegistro ?? "",
    fechaRegistro: precargado ? "" : resultado.fechaRegistro ?? "",
    usuarioActualizacion: precargado ? "" : resultado.usuarioActualizacion ?? "",
    fechaActualizacion: precargado ? "" : resultado.fechaActualizacion ?? "",
  };
};

export const BuscarPorTicket = async (numeroTicket, token, setForm) => {
  if (!numeroTicket) {
    await Swal.fire("Error", "Debe ingresar un N° de Ticket", "error");
    return;
  }

  LoadingDefault("Buscando Ticket");
  // Las recetas del ticket son registros aparte (otro endpoint): se buscan en paralelo para mostrarlas si ya existen.
  const [res, recetas] = await Promise.all([
    getFetchAsistencial(`${odontogramaTicketUrl}/${numeroTicket}`, token),
    ObtenerRecetas(numeroTicket, token),
  ]);
  Swal.close();

  const resultado = res?.resultado;
  if (!res || res.error || !resultado) {
    await Swal.fire("No encontrado", `No existe un ticket registrado con el N° ${formatearTicketAsistencial(numeroTicket)}.`, "error");
    return;
  }

  // Odontograma precargado con el de otro ticket: la receta de esa atención se muestra solo para consultar (no se copia
  // a este ticket ni se vuelve a recetar). Las anuladas no se muestran.
  const numeroTicketOrigen = resultado.precargado === true ? resultado.numeroTicketOrigen : null;
  const recetasTicketOrigen = numeroTicketOrigen
    ? (await ObtenerRecetas(numeroTicketOrigen, token)).filter((receta) => !receta.anulada)
    : [];

  setForm((prev) => ({
    ...prev,
    ...formFromOdontograma(resultado, prev),
    ...formFromRecetas(recetas),
    recetasTicketOrigen,
  }));

  if (resultado.id && resultado.precargado !== true) {
    Swal.fire("Alerta", "Este ticket ya cuenta con un Odontograma registrado.", "warning");
  }
};

// ===== Guardar (registro nuevo) =====
const lblsParaRegistrar = (form) =>
  Object.fromEntries(LBL_POR_DIENTE.map((lbl, i) => [`lbl${lbl}`, valorParaRegistrar(form[`d${i + 1}`])]));

// Cuerpo de POST /api/odontogramas-asistencial. El paciente y el ticket los resuelve el backend por numeroTicket.
const construirBodyAsistencial = (form) => ({
  id: form.id ?? null,
  numeroTicket: Number(form.numeroTicket),
  fechaOd: form.fechaExam,
  edadOd: String(form.edad ?? "").replace("años", "").trim(),
  ...lblsParaRegistrar(form),
  ...contadoresParaRegistrar(form),
  txtObservaciones: form.observaciones,
  observacionesCie10: form.observacionesCie10,
  doctorAsignado: form.nombre_medico,
  usuarioFirma: form.user_medicoFirma,
  procedimiento: form.procedimiento,
  tipoDiagnostico: form.tipoDiagnostico || null,
  destino: form.destino || null,
  observacionesDestino: form.observacionesDestino ?? "",
  // piezasConCaries / piezasAusentes son de solo lectura (las calcula el backend): no se envían.
  ...Object.fromEntries(CLAVES_HALLAZGOS.map((clave) => [clave, Boolean(form[clave])])),
});

export const SubmitDataService = async (form, token, user, limpiar, datosFooter) => {
  if (!form.numeroTicket) {
    await Swal.fire("Error", "Debe buscar un N° de Ticket válido antes de registrar el Odontograma.", "error");
    return;
  }
  // EmpleadoComboBox deja user_medicoFirma vacío si el texto no coincide con un empleado.
  if (!form.user_medicoFirma) {
    await Swal.fire("Error", "Debe asignar un médico.", "error");
    return;
  }

  // Receta (La Arena): un medicamento escrito sin agregar se avisa antes de guardar nada, y si hay receta se guarda
  // ANTES que el odontograma: es lo que más puede rechazar el backend (stock, medicamentos inactivos) y así, si falla,
  // el odontograma no se guarda y se puede reintentar sin duplicar nada.
  const errorReceta = form.esArena ? validarReceta(form) : null;
  if (errorReceta) {
    await Swal.fire("Datos incompletos", errorReceta, "warning");
    return;
  }
  const recetaPorGuardar = Boolean(form.esArena) && hayReceta(form);
  if (recetaPorGuardar && !(await GuardarReceta(form, token, user, "el Odontograma"))) return;

  const numeroTicket = form.numeroTicket; // el formulario se limpia al terminar de guardar
  const url = `${registrarAsistencialUrl}?usuario=${encodeURIComponent(user ?? "")}`;
  const mensaje = form.id ? "Odontograma actualizado correctamente." : "Odontograma registrado correctamente.";
  await RegistrarServicioAsistencialDefault(
    token,
    construirBodyAsistencial(form),
    url,
    limpiar,
    recetaPorGuardar ? `${mensaje}\nReceta registrada (medicamentos reservados).` : mensaje,
    () => PrintOdontogramaAsistencial(numeroTicket, token, datosFooter),
    // En un ticket de La Arena el mensaje de éxito ofrece imprimir el Odontograma y la Receta.
    form.esArena ? opcionesImpresion(numeroTicket, token, datosFooter) : null
  );
};

// ===== Imprimir =====
// Reporte Jasper (Ficha Odontológica Asistencial). El glob debe ser un literal para que Vite pueda resolverlo en build.
const jasperAsistencial = import.meta.glob("../../../../jaspers/ModuloAsistencial/Odontologia/OdontogramaAsistencial.jsx");
const rutaJasperAsistencial = "../../../../jaspers/ModuloAsistencial/Odontologia/OdontogramaAsistencial.jsx";

// Datos que consume el jasper, armados a partir del odontograma guardado del ticket.
const construirDatosImpresion = (resultado, digitalizacion) => {
  const paciente = resultado.paciente ?? {};
  const ticket = resultado.infoTicket ?? {};
  return {
    numeroTicket: resultado.numeroTicket ?? ticket.numeroTicket,
    nombres: `${paciente.nombres ?? ticket.pacienteNombres ?? ""} ${paciente.apellidos ?? ticket.pacienteApellidos ?? ""}`.trim(),
    dni: paciente.numeroDocumento ?? ticket.pacienteDni,
    edad: paciente.edad ?? ticket.pacienteEdad ?? resultado.edadOd,
    sexo: paciente.sexo,
    empresa: ticket.empresa,
    sede: resultado.sede ?? ticket.sede,
    fechaOd: resultado.fechaOd,
    ...Object.fromEntries(LBL_POR_DIENTE.map((lbl) => [`lbl${lbl}`, resultado[`lbl${lbl}`]])),
    txtObservaciones: resultado.txtObservaciones,
    observacionesCie10: resultado.observacionesCie10,
    procedimiento: resultado.procedimiento,
    doctorAsignado: resultado.doctorAsignado,
    usuarioFirma: resultado.usuarioFirma,
    digitalizacion,
  };
};

// Imprime el Odontograma GUARDADO de un ticket: vuelve a consultar GET /api/odontogramas-asistencial/ticket/{numeroTicket}.
export const PrintOdontogramaAsistencial = async (numeroTicket, token, datosFooter) => {
  LoadingDefault("Cargando Formato a Imprimir");

  try {
    const res = await getFetchAsistencial(`${odontogramaTicketUrl}/${numeroTicket}`, token);
    const resultado = res?.resultado;

    if (!res || res.error || !resultado) {
      Swal.fire("No encontrado", `No existe un ticket registrado con el N° ${formatearTicketAsistencial(numeroTicket)}.`, "error");
      return;
    }
    if (!resultado.id || resultado.precargado === true) {
      Swal.fire("Sin Odontograma", `El ticket N° ${formatearTicketAsistencial(numeroTicket)} todavía no tiene un Odontograma registrado.`, "warning");
      return;
    }

    const modulo = await jasperAsistencial[rutaJasperAsistencial]();
    // Firma y huella del paciente (por DNI) y sello del médico asignado: si alguno falta, el reporte deja el espacio en blanco.
    const [firmaPaciente, selloMedico] = await Promise.all([
      obtenerDigitalizacionPaciente(resultado.paciente?.numeroDocumento ?? resultado.infoTicket?.pacienteDni, token),
      obtenerDigitalizacionMedico(resultado.doctorAsignado, token),
    ]);

    await modulo.default({ ...construirDatosImpresion(resultado, [...firmaPaciente, ...selloMedico]), ...datosFooter });
    Swal.close();
  } catch (error) {
    console.error("Error al generar el reporte:", error);
    Swal.fire("Error", "Ocurrió un error al generar el reporte.", "error");
  }
};

// ===== Ficha Médica (reporte vertical) =====
// GET /api/odontogramas-asistencial/ticket/{numeroTicket}/reporte devuelve UN registro plano (OdontogramaHistorialReporteDTO):
// paciente, empresa, sede, las 32 piezas (lbl11..lbl48), contadores, observaciones, CIE-10, doctor, procedimiento, piezas con
// caries / ausentes y los 6 hallazgos. Si el ticket no tiene odontograma guardado, responde error (404).
const reporteTicketUrl = (numeroTicket) => `${odontogramaTicketUrl}/${numeroTicket}/reporte`;
const jasperFicha = import.meta.glob("../../../../jaspers/ModuloAsistencial/Odontologia/FichaOdontologicaVertical.jsx");
const rutaJasperFicha = "../../../../jaspers/ModuloAsistencial/Odontologia/FichaOdontologicaVertical.jsx";

// El cargo del trabajador en la empresa sale del ticket (TicketDTO.cargo, dentro de `infoTicket` del odontograma del ticket):
// el /reporte no lo trae. Si la consulta falla, la ficha se imprime sin cargo.
// Lo que la Ficha Médica necesita y el reporte (/reporte) no trae: el cargo del ticket y el destino del paciente (Tipo de
// destino y Observaciones del destino), que sí vienen en GET .../ticket/{numeroTicket}. Si falla, quedan en blanco.
const obtenerDatosExtraFicha = async (numeroTicket, token) => {
  try {
    const res = await getFetchAsistencial(`${odontogramaTicketUrl}/${numeroTicket}`, token);
    const resultado = res?.resultado ?? {};
    return {
      cargo: resultado.infoTicket?.cargo ?? "",
      destino: resultado.destino ?? "",
      observacionesDestino: resultado.observacionesDestino ?? "",
    };
  } catch (error) {
    console.error("No se pudieron obtener el cargo y el destino del ticket:", error);
    return { cargo: "", destino: "", observacionesDestino: "" };
  }
};

// Imprime la Ficha Médica del Odontograma GUARDADO de un ticket (siempre consulta al backend, no usa lo escrito en pantalla).
export const PrintFichaOdontologica = async (numeroTicket, token, datosFooter) => {
  if (!numeroTicket) {
    await Swal.fire("Error", "Debe buscar un ticket con Odontograma registrado, o colocar su N° en IMPRIMIR N° TICKET.", "error");
    return;
  }

  LoadingDefault("Cargando Formato a Imprimir");

  try {
    // El cargo y el destino se consultan del ticket al mismo tiempo que el reporte (si algún día el reporte los trae, ése
    // tiene prioridad).
    const [res, extra] = await Promise.all([
      getFetchAsistencial(reporteTicketUrl(numeroTicket), token),
      obtenerDatosExtraFicha(numeroTicket, token),
    ]);
    const resultado = res?.resultado;

    if (!hayRegistro(resultado)) {
      // 404 (o respuesta sin registro) = el ticket no tiene odontograma; otro error = falló la consulta.
      if (res?.error && res.status !== 404) {
        Swal.fire("Error", "No se pudo obtener el reporte del Odontograma. Intente nuevamente.", "error");
      } else {
        Swal.fire("Sin Odontograma", `El ticket N° ${formatearTicketAsistencial(numeroTicket)} todavía no tiene un Odontograma registrado.`, "warning");
      }
      return;
    }

    const modulo = await jasperFicha[rutaJasperFicha]();
    // Firma y huella del paciente (por DNI) y sello del médico asignado: si alguno falta, el reporte deja el espacio en blanco.
    const [firmaPaciente, selloMedico] = await Promise.all([
      obtenerDigitalizacionPaciente(resultado.dni, token),
      obtenerDigitalizacionMedico(resultado.doctorAsignado, token),
    ]);

    await modulo.default({
      ...resultado,
      numeroTicket: resultado.numeroTicket ?? numeroTicket,
      cargo: resultado.cargo || extra.cargo,
      destino: resultado.destino || extra.destino,
      observacionesDestino: resultado.observacionesDestino || extra.observacionesDestino,
      digitalizacion: [...firmaPaciente, ...selloMedico],
      ...datosFooter,
    });
    Swal.close();
  } catch (error) {
    console.error("Error al generar la ficha médica:", error);
    Swal.fire("Error", "Ocurrió un error al generar el reporte.", "error");
  }
};

// Datos del paciente y del ticket que imprime la Receta, con los nombres de campo del formulario que lee
// ImprimirRecetaPorTicket (n_hcl, numeroHistoriaClinica, nombres, dni, edad, sexo, diagnostico, nombre_medico, ticket*).
// Salen del odontograma del ticket (que responde siempre con el paciente y el ticket, haya o no odontograma). El
// diagnóstico de la receta son las Observaciones CIE10 del odontograma. null si el ticket no existe.
export const ObtenerDatosRecetaOdontologia = async (numeroTicket, token) => {
  const res = await getFetchAsistencial(`${odontogramaTicketUrl}/${numeroTicket}`, token);
  const resultado = res?.resultado;
  if (!res || res.error || !resultado) return null;

  const paciente = resultado.paciente ?? {};
  const ticket = resultado.infoTicket ?? {};
  return {
    ...formFromTicketInfo(ticket),
    n_hcl: String(numeroTicket),
    numeroHistoriaClinica: paciente.numeroHistoriaClinica ?? "",
    nombres: `${paciente.nombres ?? ticket.pacienteNombres ?? ""} ${paciente.apellidos ?? ticket.pacienteApellidos ?? ""}`.trim(),
    dni: paciente.numeroDocumento ?? ticket.pacienteDni ?? "",
    edad: paciente.edad ?? ticket.pacienteEdad ?? resultado.edadOd ?? "",
    sexo: convertirGenero(paciente.sexo) ?? "",
    diagnostico: resultado.observacionesCie10 ?? "",
    nombre_medico: resultado.doctorAsignado ?? "",
    esArena: esArenaDe(resultado),
  };
};

// Botones de impresión de un ticket de La Arena: el Odontograma, la Receta (con varias recetas, ésta pregunta cuál) y la
// Ficha Médica (reporte vertical). Los usan el mensaje de éxito al guardar y el botón IMPRIMIR N° TICKET.
const opcionesImpresion = (numeroTicket, token, datosFooter) => [
  { etiqueta: "Imprimir Odontograma", accion: () => PrintOdontogramaAsistencial(numeroTicket, token, datosFooter) },
  { etiqueta: "Imprimir Receta", accion: () => ImprimirRecetaPorTicket(numeroTicket, token, datosFooter, ObtenerDatosRecetaOdontologia) },
  { etiqueta: "Imprimir Ficha Médica", accion: () => PrintFichaOdontologica(numeroTicket, token, datosFooter) },
];

// Botón IMPRIMIR: pide confirmación y luego imprime el ticket indicado. Si el ticket es de La Arena (o la sede
// seleccionada lo es: `esArenaSede`) el mensaje ofrece además imprimir la Receta y la Ficha Médica del ticket.
export const ConfirmarImpresion = async (numeroTicket, token, datosFooter, esArenaSede = false) => {
  if (!numeroTicket) {
    await Swal.fire("Error", "Debe colocar un N° de Ticket", "error");
    return;
  }

  LoadingDefault("Consultando ticket");
  const datos = await ObtenerDatosRecetaOdontologia(numeroTicket, token);
  Swal.close();

  if (datos && (datos.esArena || esArenaSede)) {
    await MostrarOpcionesImpresion(
      `<b style="color:#5b6ef5;">N° Ticket: ${formatearTicketAsistencial(numeroTicket)}</b>`,
      opcionesImpresion(numeroTicket, token, datosFooter),
      { titulo: "¿Desea Imprimir Reporte?", icono: "question" }
    );
    return;
  }

  const { isConfirmed } = await Swal.fire({
    title: "¿Desea Imprimir Reporte?",
    html: `<div style='font-size:1.1em;margin-top:8px;'><b style='color:#5b6ef5;'>N° Ticket: ${formatearTicketAsistencial(numeroTicket)}</b></div>`,
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Sí, Imprimir",
    cancelButtonText: "Cancelar",
  });

  if (isConfirmed) PrintOdontogramaAsistencial(numeroTicket, token, datosFooter);
};

// ===== Editar (registro existente) =====
export const UpdateDataService = (form, token, user, limpiar, tabla, datosFooter) =>
  actualizarRegistro({
    form,
    token,
    user,
    tabla,
    limpiar,
    registrarUrl,
    buildBody: construirBody,
    onPrint: () => PrintHojaR(form.norden, token, tabla, datosFooter),
    idsExito,
  });

export const SubmitDataServiceLO = async (
  form,
  token,
  user,
  limpiar,
  tabla,
  closeModal,
  datosFooter
) => {
  if (!form.norden) {
    await Swal.fire("Error", "Datos Incompletos", "error");
    return;
  }
  Loading("Registrando Datos");
  const body = {
    norden: form.norden,
    fechaOd: form.fechaExam,
    edadOd: form.edad.replace("años", ""),
    lbl18: valorParaRegistrar(form.d1),
    lbl17: valorParaRegistrar(form.d2),
    lbl16: valorParaRegistrar(form.d3),
    lbl15: valorParaRegistrar(form.d4),
    lbl14: valorParaRegistrar(form.d5),
    lbl13: valorParaRegistrar(form.d6),
    lbl12: valorParaRegistrar(form.d7),
    lbl11: valorParaRegistrar(form.d8),

    lbl21: valorParaRegistrar(form.d9),
    lbl22: valorParaRegistrar(form.d10),
    lbl23: valorParaRegistrar(form.d11),
    lbl24: valorParaRegistrar(form.d12),
    lbl25: valorParaRegistrar(form.d13),
    lbl26: valorParaRegistrar(form.d14),
    lbl27: valorParaRegistrar(form.d15),
    lbl28: valorParaRegistrar(form.d16),

    lbl31: valorParaRegistrar(form.d25),
    lbl32: valorParaRegistrar(form.d26),
    lbl33: valorParaRegistrar(form.d27),
    lbl34: valorParaRegistrar(form.d28),
    lbl35: valorParaRegistrar(form.d29),
    lbl36: valorParaRegistrar(form.d30),
    lbl37: valorParaRegistrar(form.d31),
    lbl38: valorParaRegistrar(form.d32),

    lbl41: valorParaRegistrar(form.d24),
    lbl42: valorParaRegistrar(form.d23),
    lbl43: valorParaRegistrar(form.d22),
    lbl44: valorParaRegistrar(form.d21),
    lbl45: valorParaRegistrar(form.d20),
    lbl46: valorParaRegistrar(form.d19),
    lbl47: valorParaRegistrar(form.d18),
    lbl48: valorParaRegistrar(form.d17),

    ...contadoresParaRegistrar(form),
    txtObservaciones: form.observaciones,
    userRegistro: user,
  };
  SubmitData(body, registrarUrlLo, token).then((res) => {
    console.log(res);
    if (res.id === 1 || res.id === 0) {
      Swal.fire({
        title: "Exito",
        text: `${res.mensaje},\n¿Desea imprimir?`,
        icon: "success",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
      }).then((result) => {
        limpiar();
        closeModal();
        if (result.isConfirmed) {
          PrintHojaRLO(form.norden, token, tabla, datosFooter);
        }
      });
    } else {
      Swal.fire("Error", "Ocurrio un error al Registrar", "error");
    }
  });
};

function convertirFecha(fecha) {
  if (fecha === "") return "";
  const [dia, mes, anio] = fecha.split("-");
  return `${anio}/${mes.padStart(2, "0")}/${dia.padStart(2, "0")}`;
}

//===============Fin Zona Modificación===============
export const Loading = (text) => {
  Swal.fire({
    title: `<span style="font-size:1.3em;font-weight:bold;">${text}</span>`,
    html: `<div style=\"font-size:1.1em;\"><span style='color:#0d9488;font-weight:bold;'></span></div><div class='mt-2'>Espere por favor...</div>`,
    icon: "info",
    background: "#f0f6ff",
    color: "#22223b",
    showConfirmButton: false,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showCancelButton: true,
    cancelButtonColor: "#d33",
    confirmButtonText: "Yes, delete it!",
    customClass: {
      popup: "swal2-border-radius",
      title: "swal2-title-custom",
      htmlContainer: "swal2-html-custom",
    },
    showClass: {
      popup: "animate__animated animate__fadeInDown",
    },
    hideClass: {
      popup: "animate__animated animate__fadeOutUp",
    },
    didOpen: () => {
      Swal.showLoading();
    },
  });
};

// `silencioso`: no muestra los avisos informativos ("ya cuenta con registros" / "sin registros anteriores"),
// porque en el formulario incrustado el estado del registro ya se ve en pantalla. La elección de un N° de
// orden anterior para copiar el odontograma se conserva.
export const VerifyTR = async (nro, tabla, token, set, sede, { silencioso = false } = {}) => {
  if (!nro) {
    await Swal.fire(
      "Error",
      "Debe Introducir un Nro de Historia Clinica válido",
      "error"
    );
    return;
  }
  Loading("Validando datos");

  // Como el resto de formularios de la plantilla: el N° Orden debe pertenecer a la sede actual.
  if (sede) {
    const { estado, descripcionSede } = await validarSede(nro, sede, token);
    if (estado === "otraSede") {
      Swal.fire({
        icon: "warning",
        title: '<i class="fa-solid fa-location-dot"></i>Sede incorrecta',
        html: `El N° Orden ${nro} pertenece a la sede${descripcionSede ? `: ${descripcionSede}` : ""}.`,
      });
      return;
    }
    if (estado !== "ok") {
      Swal.fire({
        icon: "error",
        title: '<i class="fa-solid fa-triangle-exclamation"></i>Error',
        html: `Verifique el número de orden ${nro} e intente nuevamente.`,
      });
      return;
    }
  }

  getFetch(
    `/api/v01/ct/consentDigit/existenciaExamenes?nOrden=${nro}&nomService=${tabla}`,
    token
  ).then((res) => {
    console.log(res);
    if (res.id === 0) {
      //No tiene registro previo: ofrece copiar un odontograma de un N° de orden anterior
      OpenModalNorden(nro, tabla, set, token, sede, { silencioso });
    } else {
      GetInfoServicio(nro, tabla, set, token, () => {
        if (silencioso) {
          Swal.close();
          return;
        }
        Swal.fire(
          "Alerta",
          "Este paciente ya cuenta con registros de Odontograma.",
          "warning"
        );
      });
    }
  });
};

export const VerifyTRLO = async (nro, tabla, token, set, sede) => {
  if (!nro) {
    await Swal.fire(
      "Error",
      "Debe Introducir un Nro de Historia Clinica válido",
      "error"
    );
    return;
  }
  Loading("Validando datos");
  getFetch(
    `/api/v01/ct/consentDigit/existenciaExamenes?nOrden=${nro}&nomService=${tabla}`,
    token
  ).then((res) => {
    console.log(res);
    if (res.id === 0) {
      //No tiene registro previo
      VerifyTR(nro, "odontograma", token, set, sede);
    } else {
      GetInfoServicioLO(nro, tabla, set, token, () => {
        Swal.fire(
          "Alerta",
          "Este paciente ya cuenta con registros de Levantamiento de Observación.",
          "warning"
        );
      });
    }
  });
};

export const GetInfoServicioLO = (
  nro,
  tabla,
  set,
  token,
  onFinish = () => { }
) => {
  getFetch(`${obtenerReporteUrlLo}?nOrden=${nro}&nameService=${tabla}`, token)
    .then((res) => {
      if (res.norden) {
        console.log(res);
        set((prev) => ({
          ...prev,
          ...res,

          fechaExam: res.fechaOd,
          edad: res.edad + " años",
          d1: labelParaLeer(res.lbl18),
          d2: labelParaLeer(res.lbl17),
          d3: labelParaLeer(res.lbl16),
          d4: labelParaLeer(res.lbl15),
          d5: labelParaLeer(res.lbl14),
          d6: labelParaLeer(res.lbl13),
          d7: labelParaLeer(res.lbl12),
          d8: labelParaLeer(res.lbl11),

          d9: labelParaLeer(res.lbl21),
          d10: labelParaLeer(res.lbl22),
          d11: labelParaLeer(res.lbl23),
          d12: labelParaLeer(res.lbl24),
          d13: labelParaLeer(res.lbl25),
          d14: labelParaLeer(res.lbl26),
          d15: labelParaLeer(res.lbl27),
          d16: labelParaLeer(res.lbl28),

          d17: labelParaLeer(res.lbl48),
          d18: labelParaLeer(res.lbl47),
          d19: labelParaLeer(res.lbl46),
          d20: labelParaLeer(res.lbl45),
          d21: labelParaLeer(res.lbl44),
          d22: labelParaLeer(res.lbl43),
          d23: labelParaLeer(res.lbl42),
          d24: labelParaLeer(res.lbl41),

          d25: labelParaLeer(res.lbl31),
          d26: labelParaLeer(res.lbl32),
          d27: labelParaLeer(res.lbl33),
          d28: labelParaLeer(res.lbl34),
          d29: labelParaLeer(res.lbl35),
          d30: labelParaLeer(res.lbl36),
          d31: labelParaLeer(res.lbl37),
          d32: labelParaLeer(res.lbl38),

          observaciones: res.txtObservaciones || "",
        }));
      } else {
        Swal.fire("Error", "Ocurrio un error al traer los datos", "error");
      }
    })
    .finally(() => {
      onFinish();
    });
};

export const GetInfoPac = (
  nro,
  set,
  token,
  sede,
  onFinish = () => {
    Swal.close();
  }
) => {
  getFetch(
    `${obtenerInfoPacienteUrl}?nOrden=${nro}&nomSede=${sede}`,
    token
  )
    .then((res) => {
      console.log("pros", res);
      set((prev) => ({
        ...prev,
        ...res,
        nombres: res.nombresApellidos,
        edad: res.edad + " años",
        sexo: res.genero,
      }));
    })
    .finally(() => {
      onFinish();
    });
};

// Muestra los N° de orden anteriores del paciente 
export const OpenModalNorden = async (norden, tabla, set, token, sede, { silencioso = false } = {}) => {
  const list = await getFetch(`${obtenerListaNordenUrl}?nOrden=${norden}`, token);
  if (!Array.isArray(list) || list.length === 0) {
    if (silencioso) {
      // Sin aviso: GetInfoPac cierra el "Validando datos" al terminar
      GetInfoPac(norden, set, token, sede);
      return;
    }
    GetInfoPac(norden, set, token, sede, () => { });
    Swal.fire({
      title: "N° de Orden sin registros anteriores",
      text: "No hay registros anteriores para este N° de Orden.",
      icon: "warning",
    });
    return;
  }

  // Nombres de campo defensivos: el backend de este endpoint no está
  // confirmado, así que se prueban varias variantes comunes en el proyecto.
  const inputOptions = list.reduce((acc, item) => {
    const nordenItem = item.norden ?? item.nOrden ?? item.n_orden;
    const fechaItem =
      item.fecha_registro_odontograma ??
      item.fechaOd ??
      item.fecha_registro ??
      item.fecha ??
      "";
    acc[nordenItem] = `N° ${nordenItem} - ${fechaItem}`;
    return acc;
  }, {});

  const resultadoModal = await Swal.fire({
    title: "Selecciona un N° de orden",
    html: `<p style="margin:0 0 4px;color:#64748b;font-size:12px;">Elige el registro anterior</p>`,
    input: "radio",
    inputOptions,
    inputValidator: (value) => {
      if (!value) return "Debes seleccionar una opción o crear una nueva.";
    },
    showCancelButton: true,
    confirmButtonText: "Buscar",
    cancelButtonText: "Cancelar",
    allowOutsideClick: false,
    customClass: {
      popup: "swal-dinamico swal-norden-popup",
    },
    didOpen: () => {
      const popup = Swal.getPopup();

      const applyLayout = () => {
        const title = popup.querySelector(".swal2-title");
        const htmlContainer = popup.querySelector(".swal2-html-container");
        const radioGroup = popup.querySelector(".swal2-radio");
        const actions = popup.querySelector(".swal2-actions");

        popup.style.maxWidth = "350px";
        popup.style.width = "80vw";
        popup.style.maxHeight = "80vh";
        popup.style.display = "flex";
        popup.style.flexDirection = "column";
        popup.style.overflow = "hidden";

        if (title) title.style.flex = "0 0 auto";
        if (htmlContainer) htmlContainer.style.flex = "0 0 auto";
        if (actions) actions.style.flex = "0 0 auto";
        if (radioGroup) {
          radioGroup.style.flex = "1 1 auto";
          radioGroup.style.minHeight = "0";
        }
      };

      applyLayout();
      window.addEventListener("resize", applyLayout);
      popup._nordenResizeHandler = applyLayout;

      let style = document.getElementById("swal-norden-styles");
      if (!style) {
        style = document.createElement("style");
        style.id = "swal-norden-styles";
        document.head.appendChild(style);
      }
      style.textContent = `
                .swal-norden-popup {
                    padding-bottom: 1em;
                }
                .swal-norden-popup .swal2-title {
                    margin: 0;
                    padding: .5rem .5rem .5rem;
                    font-size: 1.4em;
                }
                .swal-norden-popup .swal2-html-container {
                    margin: 0.3em 0.9em 0 ;
                }
                .swal-norden-popup .swal2-radio {
                    display: flex;
                    flex-direction: column;
                    align-items: stretch;
                    gap: 6px;
                    width: auto;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 6px 6px 2px;
                    margin: 1em 1em 0 !important;
                    padding-top: 15px;
                }
                .swal-norden-popup .swal2-radio label {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    margin: 0 !important;
                    padding: 8px 12px;
                    border: 1px solid #d7dde5;
                    border-radius: 8px;
                    background: #f8fafc;
                    cursor: pointer;
                    box-sizing: border-box;
                    transition: border-color .15s ease, background-color .15s ease;
                }
                .swal-norden-popup .swal2-radio label:hover {
                    border-color: #0d9488;
                    background: #f0fdfa;
                }
                .swal-norden-popup .swal2-radio label:has(input:checked) {
                    border-color: #0d9488;
                    background: #e6fbf8;
                    box-shadow: 0 0 0 1px #0d9488 inset;
                }
                .swal-norden-popup .swal2-radio input[type="radio"] {
                    width: 16px;
                    height: 16px;
                    margin: 0;
                    accent-color: #0d9488;
                    flex-shrink: 0;
                }
                .swal-norden-popup .swal2-radio .swal2-label {
                    margin: 0;
                    font-size: 11px;
                    color: #1f2937;
                    text-align: left;
                }
                .swal-norden-popup .swal2-radio::-webkit-scrollbar {
                    width: 6px;
                }
                .swal-norden-popup .swal2-radio::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 4px;
                }
            `;
    },
    willClose: () => {
      const popup = Swal.getPopup();
      if (popup?._nordenResizeHandler) {
        window.removeEventListener("resize", popup._nordenResizeHandler);
      }
    }
  });

  const seleccion = resultadoModal.value;

  if (seleccion) {
    // Trae el odontograma del N° de orden anterior elegido 
    GetInfoServicioParaNuevoRegistro(seleccion, norden, tabla, set, token, sede, () => {
      Swal.close();
    });
  } else if (resultadoModal.dismiss === Swal.DismissReason.cancel) {
    GetInfoPac(norden, set, token, sede, () => { });
  }
};

// Trae la información de un N° de orden anterior (dientes, conteos y
// observaciones) hacia el N° de orden actual. Los datos básicos del
// paciente (nombres, sexo, edad, empresa, contrata) se traen del N° de
// orden ACTUAL, no del anterior.
export const GetInfoServicioParaNuevoRegistro = async (
  nordenBuscar,
  nordenActual,
  tabla,
  set,
  token,
  sede,
  onFinish = () => { }
) => {
  Loading("Cargando datos anteriores");
  const [res, resActual] = await Promise.all([
    getFetch(`${obtenerReporteUrl}?nOrden=${nordenBuscar}&nameService=${tabla}`, token),
    getFetch(`${obtenerInfoPacienteUrl}?nOrden=${nordenActual}&nomSede=${sede}`, token),
  ]);

  if (!res || !res.norden) {
    Swal.fire("Error", "Ocurrio un error al traer los datos anteriores", "error");
    onFinish();
    return;
  }

  const hoy = new Date();
  const fechaActual = `${hoy.getFullYear()}-${("0" + (hoy.getMonth() + 1)).slice(-2)}-${("0" + hoy.getDate()).slice(-2)}`;

  set((prev) => ({
    ...prev,
    ...resActual,

    d1: labelParaLeer(res.lbl18),
    d2: labelParaLeer(res.lbl17),
    d3: labelParaLeer(res.lbl16),
    d4: labelParaLeer(res.lbl15),
    d5: labelParaLeer(res.lbl14),
    d6: labelParaLeer(res.lbl13),
    d7: labelParaLeer(res.lbl12),
    d8: labelParaLeer(res.lbl11),

    d9: labelParaLeer(res.lbl21),
    d10: labelParaLeer(res.lbl22),
    d11: labelParaLeer(res.lbl23),
    d12: labelParaLeer(res.lbl24),
    d13: labelParaLeer(res.lbl25),
    d14: labelParaLeer(res.lbl26),
    d15: labelParaLeer(res.lbl27),
    d16: labelParaLeer(res.lbl28),

    d17: labelParaLeer(res.lbl48),
    d18: labelParaLeer(res.lbl47),
    d19: labelParaLeer(res.lbl46),
    d20: labelParaLeer(res.lbl45),
    d21: labelParaLeer(res.lbl44),
    d22: labelParaLeer(res.lbl43),
    d23: labelParaLeer(res.lbl42),
    d24: labelParaLeer(res.lbl41),

    d25: labelParaLeer(res.lbl31),
    d26: labelParaLeer(res.lbl32),
    d27: labelParaLeer(res.lbl33),
    d28: labelParaLeer(res.lbl34),
    d29: labelParaLeer(res.lbl35),
    d30: labelParaLeer(res.lbl36),
    d31: labelParaLeer(res.lbl37),
    d32: labelParaLeer(res.lbl38),

    observaciones: res.txtObservaciones || "",
    observacionesCie10: res.observacionesCie10 || "",
    noPasoExamen: res?.txtObservaciones?.includes("NO PASO EXAMEN ODONTOLOGICO") ?? false,

    // El N° de orden, código y datos básicos del paciente son SIEMPRE los
    // del N° de orden ACTUAL, nunca los del norden anterior elegido.
    norden: nordenActual,
    codOd: null,
    fechaExam: fechaActual,
    nombres: resActual?.nombresApellidos ?? prev.nombres,
    sexo: resActual?.genero ?? prev.sexo,
    edad: resActual?.edad ? `${resActual.edad} años` : prev.edad,
    empresa: resActual?.empresa ?? prev.empresa,
    contrata: resActual?.contrata ?? prev.contrata,
  }));

  onFinish();
};

export const PrintHojaR = (nro, token, tabla, datosFooter) => {
  Loading("Cargando Formato a Imprimir");

  getFetch(
    `${obtenerReporteUrl}?nOrden=${nro}&nameService=${tabla}`, //revisar
    token
  )
    .then(async (res) => {
      if (res.norden) {
        console.log(res);
        const nombre = res.nameJasper;
        console.log(nombre);
        // Buscar en subcarpetas también
        const jasperModules = import.meta.glob(
          "../../../../jaspers/ModuloAsistencial/Odontologia/**/*.jsx"
        );
        // Determinar la ruta según el nombre del jasper
        let rutaArchivo;
        if (nombre === "Odontograma_Digitalizado" || nombre === "Odontograma_lo_Digitalizado") {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/OdontogramaDigitalizado/${nombre}.jsx`;
        } else {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/${nombre}.jsx`;
        }
        const modulo = await jasperModules[rutaArchivo]();
        // Ejecuta la función exportada por default con los datos
        if (typeof modulo.default === "function") {
          modulo.default({ ...res, ...datosFooter });
        } else {
          console.error(
            `El archivo ${nombre}.jsx no exporta una función por defecto`
          );
        }
      }
    })
    .finally(() => {
      Swal.close();
    });
};

export const PrintHojaRLO = (nro, token, tabla, datosFooter) => {
  Loading("Cargando Formato a Imprimir");

  getFetch(
    `${obtenerReporteUrlLo}?nOrden=${nro}&nameService=${tabla}`, //revisar
    token
  )
    .then(async (res) => {
      if (res.norden) {
        console.log(res);
        const nombre = res.nameJasper;
        console.log(nombre);
        // Buscar en subcarpetas también
        const jasperModules = import.meta.glob(
          "../../../../jaspers/ModuloAsistencial/Odontologia/**/*.jsx"
        );
        // Determinar la ruta según el nombre del jasper
        let rutaArchivo;
        if (nombre === "Odontograma_Digitalizado" || nombre === "Odontograma_lo_Digitalizado") {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/OdontogramaDigitalizado/${nombre}.jsx`;
        } else {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/${nombre}.jsx`;
        }
        const modulo = await jasperModules[rutaArchivo]();
        // Ejecuta la función exportada por default con los datos
        if (typeof modulo.default === "function") {
          modulo.default({ ...res, ...datosFooter });
        } else {
          console.error(
            `El archivo ${nombre}.jsx no exporta una función por defecto`
          );
        }
      }
    })
    .finally(() => {
      Swal.close();
    });
};

export const PrintConsultaEjecutada = (inicio, fin, token, datosFooter) => {
  Loading("Cargando Formato a Imprimir");
  getFetch(
    `${reporteConsultaUrl}?inicio=${inicio}&fin=${fin}`, //revisar
    token
  )
    .then(async (res) => {
      if (res.nameJasper) {
        console.log(res);
        const nombre = res.nameJasper;
        console.log(nombre);
        // Buscar en subcarpetas también
        const jasperModules = import.meta.glob(
          "../../../../jaspers/ModuloAsistencial/Odontologia/**/*.jsx"
        );
        // Determinar la ruta según el nombre del jasper
        let rutaArchivo;
        if (nombre === "Odontograma_Digitalizado" || nombre === "Odontograma_lo_Digitalizado") {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/OdontogramaDigitalizado/${nombre}.jsx`;
        } else {
          rutaArchivo = `../../../../jaspers/ModuloAsistencial/Odontologia/${nombre}.jsx`;
        }
        const modulo = await jasperModules[rutaArchivo]();
        // Ejecuta la función exportada por default con los datos
        if (typeof modulo.default === "function") {
          modulo.default({ ...res, ...datosFooter });
        } else {
          console.error(
            `El archivo ${nombre}.jsx no exporta una función por defecto`
          );
        }
      }
    })
    .finally(() => {
      Swal.close();
    });
};

export const getInfoTabla = (nombreSearch, codigoSearch, setData, token) => {
  try {
    getFetch(
      `/api/v01/ct/odontograma/obtenerOdontogramaPorFiltros?${codigoSearch == "" ? "" : `nOrden=${codigoSearch}`
      }
    ${nombreSearch == "" ? "" : `&nombres=${nombreSearch}`}`,
      token
    ).then((res) => {
      console.log("pros", res);
      setData(res);
    });
  } catch (error) {
    console.error("Error en getInfoTabla:", error);
    Swal.fire(
      "Error",
      "Ocurrió un error al obtener los datos de la tabla",
      "error"
    );
  }
};
