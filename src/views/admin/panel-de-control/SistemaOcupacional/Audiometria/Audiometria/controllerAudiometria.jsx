import Swal from "sweetalert2";
import {
  existeRegistro,
  GetInfoPacDefault,
  GetInfoServicioDefault,
  LoadingDefault,
  PrintHojaRDefault,
} from "../../../../../utils/functionUtils";
import { formatearFechaCorta } from "../../../../../utils/formatDateUtils";
import { sellarAuditoria } from "../../../../../utils/auditoriaUtils";
import {
  guardarRegistro,
  actualizarRegistro,
  validarSede,
} from "../../../../../utils/registroOcupacionalUtils";
import { getFetch } from "../../../getFetch/getFetch";
import { elegirNordenHistorial } from "../../../../../utils/historialNordenUtils";

// nameService del examen (también lo usa Auditoría de Protocolos para abrir el reporte)
export const TABLA_AUDIOMETRIA = "audiometria_2023";

// ================= URLs =================
const obtenerReporteUrl =
  "/api/v01/ct/manipuladores/obtenerReporteAudiometria";
const registrarUrl =
  "/api/v01/ct/manipuladores/registrarActualizarManipuladoresAudiometria";
const obtenerHistorialUrl =
  "/api/v01/ct/manipuladores/obtenerHistorialAudiometria";

const MENSAJE_BLOQUEO_AUDIOMETRIA_OHLA =
  "No se puede registrar porque este paciente ya cuenta con registros de Audiometría (OHLA).";

// Igual que en Audiometría OHLA: si el paciente ya tiene un registro OHLA
// (tabla audiometria_po) y todavía no tiene su propio registro de
// Audiometría Normal (tabla), se bloquea tanto la carga como el guardado.
const verificarBloqueoAudiometriaOhla = async (nro, tabla, token) => {
  const [existePropia, existeOhla] = await Promise.all([
    existeRegistro(nro, tabla, token),
    existeRegistro(nro, "audiometria_po", token),
  ]);
  return { bloqueado: !existePropia && existeOhla, existePropia, existeOhla };
};

// Campos del examen (todo lo que NO es dato del paciente, firma ni auditoría). Lo usan la carga de un registro
// existente y la copia desde un N° de orden anterior (ver VerifyTR).
const mapExamenAudiometria = (res) => ({
  sordera: res.rbsasorderaSi,
  acufenos: res.rbsaacufenosSi,
  vertigo: res.rbsavertigoSi,
  otalgia: res.rbsaotalgiaSi,
  secrecion_otica: res.rbsasecrecionSi,
  otros_sintomas_orl: res.txtsaotrossintomas,

  rinitis: res.rbamrenitisSi,
  sinusitis: res.rbamsinusitisSi,
  otitis_media_cronica: res.rbamotitisSi,
  medicamentos_ototoxicos: res.rbamototoxicosSi,
  meningitis: res.rbammeningitisSi,
  tec: res.rbamtecSi,
  sordera_am: res.rbamsorderaSi,
  parotiditis: res.rbamparotiditisSi,
  sarampion: res.rbamsarampionSi,
  tbc: res.rbamtbcSi,
  cuales_antecedentes: res.txtamcuales,

  exposicion_ruido: res.rbeoexposicionSi,
  protectores_auditivos: res.rbeoprotectoresSi,
  exposicion_quimicos: res.rbeosustanciasSi,

  promedio_horas: res.rbte0a2
    ? "0-2"
    : res.rbte2a4
      ? "2-4"
      : res.rbte4a6
        ? "4-6"
        : res.rbte6a8
          ? "6-8"
          : res.rbte8a10
            ? "8-10"
            : res.rbte10a12
              ? "10-12"
              : res.rbtem12
                ? ">12"
                : res.rbteeventual
                  ? "EVENTUAL"
                  : "",
  anios_exposicion: res.txtanios,
  meses_exposicion: res.txtmeses,

  tapones: res.chktapones,
  orejeras: res.chkorejeras,

  plomo_hrs: res.txthplomo,
  mercurio_hrs: res.txthmercurio,
  tolueno_hrs: res.txthtolueno,
  xileno_hrs: res.txthxileno,
  plaguicidas_hrs: res.txthplaguic,
  organofosforados_hrs: res.txthorganofos,

  plomo_anios: res.txttplomo,
  mercurio_anios: res.txttmercurio,
  tolueno_anios: res.txtttolueno,
  xileno_anios: res.txttxileno,
  plaguicidas_anios: res.txttplaguic,
  organofosforados_anios: res.txttorganofos,
  otros_quimicos: res.txteootros,

  practica_tiro: res.rbaepraticaSi,
  uso_walkman: res.rbaeusoSi,
  otros_antecedentes: res.rbaeotrosSi,
  cuales_antecedentes_extralaborales: res.txtaecuales,
  otoscopia_odiocho: res.txtood,
  otoscopia_odilzquierdo: res.txtooi,

  od_500: res.od500,
  od_1000: res.od1000,
  od_2000: res.od2000,
  od_3000: res.od3000,
  od_4000: res.od4000,
  od_6000: res.od6000,
  od_8000: res.od8000,

  oi_500: res.oi500,
  oi_1000: res.oi1000,
  oi_2000: res.oi2000,
  oi_3000: res.oi3000,
  oi_4000: res.oi4000,
  oi_6000: res.oi6000,
  oi_8000: res.oi8000,

  diagnostico_od: res.txtdiagOd,
  diagnostico_oi: res.txtdiagOi,
  comentarios_audiometria: res.txtcomentarios,
  proteccion_simpleODoble: res.chkrpasimple
    ? "SIMPLE"
    : res.chkrpadoble
      ? "DOBLE"
      : "",
  control_semestralOAnual: res.chkcasemestral
    ? "SEMESTRAL"
    : res.chkcaanual
      ? "ANUAL"
      : "",
  recomendaciones_otras: res.txtotrasrecomendaciones,

  od_o_500: res.od1500,
  od_o_1000: res.od11000,
  od_o_2000: res.od12000,
  od_o_3000: res.od13000,
  od_o_4000: res.od14000,
  od_o_6000: res.od16000,
  od_o_8000: res.od18000,

  oi_o_500: res.oi1500,
  oi_o_1000: res.oi11000,
  oi_o_2000: res.oi12000,
  oi_o_3000: res.oi13000,
  oi_o_4000: res.oi14000,
  oi_o_6000: res.oi16000,
  oi_o_8000: res.oi18000,
  conclusionesCie10: res.conclusionesCie10,
});

// ================= GET INFO SERVICIO (edición) =================
export const GetInfoServicioEditar = async (
  nro,
  tabla,
  set,
  token,
  onFinish = () => { }
) => {
  const res = await GetInfoServicioDefault(
    nro,
    tabla,
    token,
    obtenerReporteUrl,
    onFinish
  );

  if (res) {
    set((prev) => ({
      ...prev,
      codAu: res.codAu,
      norden: res.norden ?? "",
      fecha: res.fechaAu,

      nomExam: res.nomExam ?? "",
      dni: res.dni ?? "",

      nombres: res.nombres ?? "",
      fechaNacimiento: formatearFechaCorta(res.fechaNac ?? ""),
      lugarNacimiento: res.lugarNacimiento ?? "",
      edad: res.edad ?? "",
      sexo: res.sexo === "M" ? "MASCULINO" : "FEMENINO",
      estadoCivil: res.estadoCivil ?? "",
      nivelEstudios: res.nivelEstudio ?? "",
      // Datos Laborales
      empresa: res.empresa ?? "",
      contrata: res.contrata ?? "",
      ocupacion: res.areaTrabajo ?? "",
      cargoDesempenar: res.ocupacion ?? "",

      ...mapExamenAudiometria(res),

      user_medicoFirma: res.usuarioFirma ? res.usuarioFirma : prev.user_medicoFirma,
      user_doctorAsignado: res.doctorAsignado,

      // Auditoría. AudiometriaReporteDTO no devuelve quién registró ni fechas de registro/edición:
      // quedan vacías (el backend tendría que agregarlas al reporte).
      userRegistro: "",
      fechaRegistro: "",
      usuarioActualizacion: "",
      fechaActualizacion: "",
      tieneRegistro: true,
    }));
  }
};

// Copia el examen de un N° de orden ANTERIOR al formulario del N° actual: solo los campos del examen. No se
// copian datos del paciente, firmas, fecha ni auditoría (el registro sigue siendo nuevo). Devuelve si se pudo copiar.
export const GetInfoServicioDesdeHistorial = async (nordenAnterior, tabla, set, token) => {
  try {
    const res = await getFetch(`${obtenerReporteUrl}?nOrden=${nordenAnterior}&nameService=${tabla}`, token);
    if (!res || res.error || !res.norden) return false;
    set((prev) => ({ ...prev, ...mapExamenAudiometria(res) }));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
};

// ================= BODY =================
// Campos propios del formulario (sin auditoría): el usuario que registra lo agrega sellarAuditoria.
const construirBase = (form) => ({
  codAu: form.codAu,
  norden: form.norden,
  fechaAu: form.fecha,

  rbsasorderaSi: form.sordera,
  rbsasorderaNo: !form.sordera,
  rbsaacufenosSi: form.acufenos,
  rbsaacufenosNo: !form.acufenos,
  rbsavertigoSi: form.vertigo,
  rbsavertigoNo: !form.vertigo,
  rbsaotalgiaSi: form.otalgia,
  rbsaotalgiaNo: !form.otalgia,
  rbsasecrecionSi: form.secrecion_otica,
  rbsasecrecionNo: !form.secrecion_otica,
  txtsaotrossintomas: form.otros_sintomas_orl,

  rbamrenitisSi: form.rinitis,
  rbamrenitisNo: !form.rinitis,
  rbamsinusitisSi: form.sinusitis,
  rbamsinusitisNo: !form.sinusitis,
  rbamotitisSi: form.otitis_media_cronica,
  rbamotitisNo: !form.otitis_media_cronica,
  rbamototoxicosSi: form.medicamentos_ototoxicos,
  rbamototoxicosNo: !form.medicamentos_ototoxicos,
  rbammeningitisSi: form.meningitis,
  rbammeningitisNo: !form.meningitis,
  rbamtecSi: form.tec,
  rbamtecNo: !form.tec,
  rbamsorderaSi: form.sordera_am,
  rbamsorderaNo: !form.sordera_am,
  rbamparotiditisSi: form.parotiditis,
  rbamparotiditisNo: !form.parotiditis,
  rbamsarampionSi: form.sarampion,
  rbamsarampionNo: !form.sarampion,
  rbamtbcSi: form.tbc,
  rbamtbcNo: !form.tbc,
  txtamcuales: form.cuales_antecedentes,

  rbeoexposicionSi: form.exposicion_ruido,
  rbeoexposicionNo: !form.exposicion_ruido,
  rbeoprotectoresSi: form.protectores_auditivos,
  rbeoprotectoresNo: !form.protectores_auditivos,
  rbeosustanciasSi: form.exposicion_quimicos,
  rbeosustanciasNo: !form.exposicion_quimicos,

  rbte0a2: form.promedio_horas == "0-2",
  rbte2a4: form.promedio_horas == "2-4",
  rbte4a6: form.promedio_horas == "4-6",
  rbte6a8: form.promedio_horas == "6-8",
  rbte8a10: form.promedio_horas == "8-10",
  rbte10a12: form.promedio_horas == "10-12",
  rbtem12: form.promedio_horas == ">12",
  rbteeventual: form.promedio_horas == "EVENTUAL",
  txtanios: form.anios_exposicion,
  txtmeses: form.meses_exposicion,

  chktapones: form.tapones,
  chkorejeras: form.orejeras,
  txthplomo: form.plomo_hrs,
  txthmercurio: form.mercurio_hrs,
  txthtolueno: form.tolueno_hrs,
  txthxileno: form.xileno_hrs,
  txthplaguic: form.plaguicidas_hrs,
  txthorganofos: form.organofosforados_hrs,

  txttplomo: form.plomo_anios,
  txttmercurio: form.mercurio_anios,
  txtttolueno: form.tolueno_anios,
  txttxileno: form.xileno_anios,
  txttplaguic: form.plaguicidas_anios,
  txttorganofos: form.organofosforados_anios,
  txteootros: form.otros_quimicos,

  rbaepraticaSi: form.practica_tiro,
  rbaepraticaNo: !form.practica_tiro,
  rbaeusoSi: form.uso_walkman,
  rbaeusoNo: !form.uso_walkman,
  rbaeotrosSi: form.otros_antecedentes,
  rbaeotrosNo: !form.otros_antecedentes,
  txtaecuales: form.cuales_antecedentes_extralaborales,
  txtood: form.otoscopia_odiocho,
  txtooi: form.otoscopia_odilzquierdo,

  od500: form.od_500,
  od1000: form.od_1000,
  od2000: form.od_2000,
  od3000: form.od_3000,
  od4000: form.od_4000,
  od6000: form.od_6000,
  od8000: form.od_8000,

  oi500: form.oi_500,
  oi1000: form.oi_1000,
  oi2000: form.oi_2000,
  oi3000: form.oi_3000,
  oi4000: form.oi_4000,
  oi6000: form.oi_6000,
  oi8000: form.oi_8000,

  txtdiagOd: form.diagnostico_od,
  txtdiagOi: form.diagnostico_oi,
  txtcomentarios: form.comentarios_audiometria,
  chkrpasimple: form.proteccion_simpleODoble == "SIMPLE",
  chkrpadoble: form.proteccion_simpleODoble == "DOBLE",
  chkcasemestral: form.control_semestralOAnual == "SEMESTRAL",
  chkcaanual: form.control_semestralOAnual == "ANUAL",
  txtotrasrecomendaciones: form.recomendaciones_otras,

  od1500: form.od_o_500,
  od11000: form.od_o_1000,
  od12000: form.od_o_2000,
  od13000: form.od_o_3000,
  od14000: form.od_o_4000,
  od16000: form.od_o_6000,
  od18000: form.od_o_8000,

  oi1500: form.oi_o_500,
  oi11000: form.oi_o_1000,
  oi12000: form.oi_o_2000,
  oi13000: form.oi_o_3000,
  oi14000: form.oi_o_4000,
  oi16000: form.oi_o_6000,
  oi18000: form.oi_o_8000,

  userMedicoOcup: "",
  formato: "",
  conclusionesCie10: form.conclusionesCie10,
  usuarioFirma: form.user_medicoFirma,
  doctorAsignado: form.user_doctorAsignado,
});

// Body completo (creación / actualización). El reporte (GET) no devuelve quién registró, así que al editar,
// si no se conoce el creador, se manda el usuario en sesión (como siempre) en vez de null para no borrarlo.
const construirBody = (form, user, esActualizacion) =>
  sellarAuditoria(construirBase(form), {
    user,
    esActualizacion,
    userRegistro: form.userRegistro || user,
    fechaRegistro: form.fechaRegistro,
  });

// ================= GUARDAR / EDITAR =================
// Antes de guardar se aplica el bloqueo por Audiometría OHLA (ver verificarBloqueoAudiometriaOhla).
const guardarConBloqueo = async (accion, form, token, user, limpiar, tabla, datosFooter) => {
  if (!form.norden) {
    await Swal.fire("Error", "Datos incompletos", "error");
    return;
  }

  const { bloqueado } = await verificarBloqueoAudiometriaOhla(form.norden, tabla, token);
  if (bloqueado) {
    await Swal.fire("Error", MENSAJE_BLOQUEO_AUDIOMETRIA_OHLA, "error");
    return;
  }

  await accion({
    form,
    token,
    user,
    tabla,
    limpiar,
    registrarUrl,
    buildBody: construirBody,
    onPrint: () => PrintHojaR(form.norden, token, tabla, datosFooter),
  });
};

export const SubmitDataService = (form, token, user, limpiar, tabla, datosFooter) =>
  guardarConBloqueo(guardarRegistro, form, token, user, limpiar, tabla, datosFooter);

export const UpdateDataService = (form, token, user, limpiar, tabla, datosFooter) =>
  guardarConBloqueo(actualizarRegistro, form, token, user, limpiar, tabla, datosFooter);

// ================= PRINT =================
export const PrintHojaR = (nro, token, tabla, datosFooter) => {
  const jasperModules = import.meta.glob(
    "../../../../../jaspers/Audiometria/LegacyAudiometria/*.jsx"
  );

  PrintHojaRDefault(
    nro,
    token,
    tabla,
    datosFooter,
    obtenerReporteUrl,
    jasperModules,
    "../../../../../jaspers/Audiometria/LegacyAudiometria"
  );
};

// ================= VERIFY =================
// Además del nuevo/existente, aplica el bloqueo por Audiometría OHLA y valida que el N° Orden pertenezca a la sede.
// `silencioso`: al encontrar un registro existente solo cierra el "Validando datos", sin el aviso de
// "ya cuenta con registros" (formulario incrustado, donde el estado del registro ya se ve en pantalla).
export const VerifyTR = async (nro, tabla, token, set, sede, { silencioso = false } = {}) => {
  if (!nro) {
    await Swal.fire({
      icon: "error",
      title: '<i class="fa-solid fa-keyboard"></i>Error',
      html: "Debe Introducir un N° Orden válido",
    });
    return;
  }

  LoadingDefault("Validando datos");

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

  let existePropia, bloqueado;
  try {
    ({ existePropia, bloqueado } = await verificarBloqueoAudiometriaOhla(nro, tabla, token));
  } catch (error) {
    Swal.close();
    await Swal.fire("Error", "Ocurrió un error al validar el Nro de Orden.", "error");
    return;
  }
  Swal.close();

  if (bloqueado) {
    await Swal.fire("Error", MENSAJE_BLOQUEO_AUDIOMETRIA_OHLA, "error");
    return; // no se cargan datos
  }

  if (existePropia) {
    GetInfoServicioEditar(nro, tabla, set, token, () => {
      if (silencioso) {
        Swal.close();
        return;
      }
      Swal.fire({
        icon: "warning",
        title: '<i class="fa-solid fa-clipboard-check"></i>Alerta',
        html: "Este paciente ya cuenta con registros de Audiometría.",
      });
    });
    return;
  }

  const cargado = await GetInfoServicio(nro, set, token, sede);
  if (!cargado) return;

  // Registro nuevo: se ofrece copiar el examen de un N° de orden anterior del paciente (después de las validaciones).
  const { norden: nordenAnterior } = await elegirNordenHistorial({
    url: obtenerHistorialUrl,
    norden: nro,
    token,
  });
  if (!nordenAnterior) return;
  LoadingDefault("Cargando datos del N° de orden anterior");
  const copiado = await GetInfoServicioDesdeHistorial(nordenAnterior, tabla, set, token);
  Swal.close();
  if (!copiado) {
    await Swal.fire("Aviso", "No se pudo traer la información del N° de orden anterior.", "warning");
  }
};

// ================= GET INFO SERVICIO (registro nuevo) =================
export const GetInfoServicio = async (nro, set, token, sede) => {
  const res = await GetInfoPacDefault(nro, token, sede);

  if (!res || res.error || !res.nombresApellidos) {
    await Swal.fire(
      "Error",
      "No se encontró información para el Nro de Orden ingresado.",
      "error"
    );
    return false;
  }

  set((prev) => ({
    ...prev,
    ...res,
    nombres: res.nombresApellidos ?? "",
    fechaNacimiento: formatearFechaCorta(res.fechaNac ?? ""),
    edad: res.edad,
    ocupacion: res.areaO ?? "",
    nombreExamen: res.nomExam ?? "",
    cargoDesempenar: res.cargo ?? "",
    lugarNacimiento: res.lugarNacimiento ?? "",
    sexo: res.genero === "M" ? "MASCULINO" : "FEMENINO",
    tieneRegistro: false,
  }));
  return true;
};
