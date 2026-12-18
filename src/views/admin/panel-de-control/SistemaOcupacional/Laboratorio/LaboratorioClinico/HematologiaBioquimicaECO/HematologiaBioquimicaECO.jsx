import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { getFetch } from "../../../../getFetch/getFetch";
import {
  InputTextOneLine,
  InputTextArea,
  InputCheckbox,
  SectionFieldset,
  InputsRadioGroup,
  CIE10List
} from '../../../../../../components/reusableComponents/ResusableComponents';
import SearchButton from "../../../../../../components/reusableComponents/SearchButton";
import AccionesRegistroHeader from "../../../../../../components/reusableComponents/AccionesRegistroHeader";
import AuditoriaRegistro from "../../../../../../components/reusableComponents/AuditoriaRegistro";
import { getToday, getFechaHoraActual } from "../../../../../../utils/helpers";
import { buildAuditoria } from "../../../../../../utils/auditoriaUtils";
import { useForm } from "../../../../../../hooks/useForm";
import { useSessionData } from '../../../../../../hooks/useSessionData';
import { useRegistroEditable } from "../../../../../../hooks/useRegistroEditable";
import { handleSubirArchivo, handleSubirArchivoMasivo, PrintHojaR, ReadArchivosForm, SubmitDataService, TABLA_LAB_CLINICO, UpdateDataService, VerifyTR } from "./controllerHematologiaBioquimicaECO";
import EmpleadoComboBox from "../../../../../../components/reusableComponents/EmpleadoComboBox";
import BotonesForm from "../../../../../../components/templates/BotonesForm";
import ButtonsPDF from "../../../../../../components/reusableComponents/ButtonsPDF";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload } from "@fortawesome/free-solid-svg-icons";
import { textoDocumento } from '../../../../../../utils/documentoPaciente';
import { coincideSerie, confirmarImportacionHematologia, ErrorArchivoExcel, escapar, leerExcelHematologia } from "./importarExcelHematologia";
import ModalSubidaMasivaHematologia from "./ModalSubidaMasivaHematologia";

const tabla = TABLA_LAB_CLINICO;

// Campos que el usuario puede editar en este formulario (para resaltar/revertir cambios).
const CAMPOS_EDITABLES = [
  "fechaExamen",
  "grupoSanguineo",
  "factorRh",
  "hemoglobina",
  "hematocrito",
  "vsg",
  "leucocitos",
  "hematies",
  "plaquetas",
  "neutrofilos",
  "abastonados",
  "segmentados",
  "monocitos",
  "eosinofilos",
  "basofilos",
  "linfocitos",
  "rpr",
  "vih",
  "glucosa",
  "creatinina",
  "color",
  "aspecto",
  "densidad",
  "ph",
  "nitritos",
  "proteinas",
  "cetonas",
  "leucocitosExamenQuimico",
  "acAscorbico",
  "urobilinogeno",
  "bilirrubina",
  "glucosaExamenQuimico",
  "sangre",
  "leucocitosSedimentoUnitario",
  "hematiesSedimentoUnitario",
  "celEpiteliales",
  "cristales",
  "cilindros",
  "bacterias",
  "gramSc",
  "otros",
  "cocaina",
  "marihuana",
  "observaciones",
  "observacionesCie10",
  "notasDoctor",
  "user_medicoFirma",
  "nombre_medico",
  "user_doctorAsignado",
  "nombre_doctorAsignado",
];

// Con `nOrdenInicial` el formulario va incrustado (p. ej. Auditoría de Protocolos): carga esa orden al abrir,
// no guarda su borrador ni muestra el checklist de exámenes, y avisa con `onGuardado` al registrar o actualizar.
export default function HematologiaBioquimicaECO({ nOrdenInicial, onGuardado }) {
  const embebido = Boolean(nOrdenInicial);
  const today = getToday();

  const [showOnlyPassed, setShowOnlyPassed] = useState(false);
  const { token, userlogued, selectedSede, userName } = useSessionData();

  const EXAMENES_LABORATORIO = [
    {
      title: "Laboratorio Clínico",
      items: [
        { label: "Lab. Clínico", name: "labClinico", tabla: "lab_clinico" },
        { label: "Hemograma", name: "Hemograma", tabla: "hemograma_autom" },
        { label: "Hemoglobina", name: "Hemoglobina", tabla: "lab_clinico_hemoglobina" },
      ]
    },
    //   ],
    // },
    //titulo Analisis Bioquimicos
    {
      title: "Análisis Bioquímicos",
      items: [
        { label: "Perfil Lipidico", name: "PerfilLipidico", tabla: "analisis_bioquimicos" },
        { label: "Perfil Renal", name: "PerfilRenal", tabla: "l_bioquimica" },
        { label: "Acido Urico", name: "AcidoUrico", tabla: "ac_bioquimica2022" },
        { label: "Perfil Hepatico", name: "PerfilHepatico", tabla: "perfil_hepatico" },
        { label: "Riesgo Coronario", name: "RiesgoCoronario", tabla: "riesgocoronario" },
        { label: "Tolerancia a la Glucosa", name: "ToleranciaGlucosa", tabla: "glucosatolerancia" },
        { label: "Glucosa Basal", name: "GlucosaBasal", tabla: "analisis_bioquimicos_glucosa_basal" },
        { label: "PCR-Ultrasensible", name: "PCRUltrasensible", tabla: "pcr_ultrasensible" },
      ]
    },

    //Inmunologia
    {
      title: "Inmunologia",
      items: [
        { label: "Gonadotropina", name: "Gonadotropina", tabla: "lgonadotropina" },
        { label: "BK - KOH", name: "BKKOH", tabla: "microbiologia" },
        { label: "BK - KOH Directo", name: "BKKOH", tabla: "koh" },
        { label: "Aglutinaciones", name: "Aglutinaciones", tabla: "inmunologia" },
        { label: "Hepatitis", name: "Hepatitis", tabla: "lhepatitis" },
        { label: "VDRL", name: "VDRL", tabla: "inmunologia_vdrl" },
        { label: "VIH", name: "VIH", tabla: "vih" },
        { label: "Thevenon", name: "Thevenon", tabla: "vih" },
      ]
    },

    //Toxicologia
    {
      title: "Toxicologia",
      items: [
        { label: "Toxicologia-Panel 2D", name: "Panel2D", tabla: "panel2d" },
        { label: "Toxicologia-Panel 3D", name: "Panel3D", tabla: "panel3d" },
        { label: "Toxicologia-Panel 4D", name: "Panel4D", tabla: "panel4d" },
        { label: "Toxicologia-Panel 5D", name: "Panel5D", tabla: "toxicologia" },
        { label: "Toxicologia-Panel 10D", name: "Panel10D", tabla: "panel10d" },
        { label: "Etanol saliva", name: "EtanolSaliva", tabla: "etanol_saliva" },
      ]
    },

    //Manipuladores
    {
      title: "MANIPULADORES",
      items: [
        { label: "Coprocultivo", name: "Coprocultivo", tabla: "ac_coprocultivo" },
        { label: "Coproparasitológico", name: "Coproparasitológico", tabla: "ac_coproparasitologico" },
        { label: "Examen orina", name: "ExamenOrina", tabla: "lab_clinico_examen_orina" },
      ]
    },

    //Pruebas Covid
    {
      title: "Pruebas Covid",
      items: [
        { label: "Prueba Cualitativa Antígenos", name: "PruebaAntigenos", tabla: "examen_inmunologico" },
      ]
    },

    //Consentimientos
    {
      title: "Consentimientos",
      items: [
        { label: "Muestra de Sangre", name: "consentimientoDosaje", tabla: "consent_Muestra_Sangre" },
        { label: "Const - Panel 2D", name: "Consentimiento2d", tabla: "con_panel2D" },
        { label: "Const - Panel 3D", name: "Consentimiento3d", tabla: "con_panel3D" },
        { label: "Const - Panel 4D", name: "Consentimiento4d", tabla: "con_panel4D" },
        { label: "Const - Panel 5D", name: "Consentimiento5d", tabla: "con_panel5D" },
        { label: "Const - Panel 10D", name: "Consentimiento10d", tabla: "con_panel10D" },
        { label: "Const - Marihuana", name: "ConsentimientoMari", tabla: "consent_marihuana" },
        { label: "Consentimiento Boro", name: "ConsentimientoBoro", tabla: "consent_boro" },
      ]
    },
  ]

  const initialFormState = {
    norden: embebido ? String(nOrdenInicial) : "",
    codLabclinico: null,
    fechaExamen: today,

    nombreExamen: "",

    responsable: "",
    gfSangPedido: "",

    dni: "",
    nombres: "",
    apellidos: "",
    fechaNacimiento: "",
    lugarNacimiento: "",
    edad: "",
    sexo: "",
    estadoCivil: "",
    nivelEstudios: "",

    // Datos Laborales
    empresa: "",
    contrata: "",
    ocupacion: "",
    cargoDesempenar: "",

    grupoSanguineo: "",
    factorRh: "",

    hemoglobina: "",
    hematocrito: "",
    vsg: "",
    leucocitos: "",
    hematies: "",
    plaquetas: "",
    neutrofilos: "",
    abastonados: "",
    segmentados: "",
    monocitos: "",
    eosinofilos: "",
    basofilos: "",
    linfocitos: "",

    rpr: 'N/A',
    vih: 'N/A',
    glucosa: "",
    creatinina: "",
    dataTabla: [],

    // Campos de Examen de Orina - Estados iniciales
    color: 'AMARILLO CLARO',
    aspecto: 'TRANSPARENTE',
    densidad: '',
    ph: '',

    nitritos: 'NEGATIVO',
    proteinas: 'NEGATIVO',
    cetonas: 'NEGATIVO',
    leucocitosExamenQuimico: 'NEGATIVO',
    acAscorbico: 'NEGATIVO',
    urobilinogeno: 'NEGATIVO',
    bilirrubina: 'NEGATIVO',
    glucosaExamenQuimico: 'NEGATIVO',
    sangre: 'NEGATIVO',

    leucocitosSedimentoUnitario: '0-1',
    hematiesSedimentoUnitario: '0-0',
    celEpiteliales: 'ESCASAS',
    cristales: 'NO SE OBSERVAN',
    cilindros: 'NO SE OBSERVAN',
    bacterias: 'NO SE OBSERVAN',
    gramSc: 'NO SE OBSERVAN',
    otros: 'NO SE OBSERVAN',

    cocaina: '',
    marihuana: '',

    observaciones: '',
    observacionesCie10: '',

    notasDoctor: "",

    SubirDoc: false,
    nomenclatura: "LABORATORIO MANIPULADORES",

    // Médico que Certifica //BUSCADOR
    nombre_medico: userName,
    user_medicoFirma: userlogued,

    nombre_doctorAsignado: "",
    user_doctorAsignado: "",

    listExamLab: EXAMENES_LABORATORIO,

    // Control de UI: false = mostrar Guardar (nuevo) / true = mostrar Editar (ya existe)
    tieneRegistro: false,

    // Auditoría
    userRegistro: "",
    fechaRegistro: "",
    usuarioActualizacion: "",
    fechaActualizacion: "",
  };


  const [visualerOpen, setVisualerOpen] = useState(null)
  const [subidaMasivaAbierta, setSubidaMasivaAbierta] = useState(false)

  const {
    form,
    setForm,
    handleChange,
    handleClearnotO,
    handlePrintDefault,
    handleChangeNumber,
    handleChangeNumberDecimals,
    handleChangeSimple,
    handleClear,
    handleFocusNext,
    handleRadioButton,
  } = useForm(initialFormState, { storageKey: embebido ? undefined : "laboratorioClinico" });

  const {
    edicionHabilitada,
    habilitarEdicion,
    camposDeshabilitados,
    isFieldEdited,
    revertField,
    revertFields,
  } = useRegistroEditable(form, setForm, { tieneRegistro: form.tieneRegistro, camposEditables: CAMPOS_EDITABLES });

  // El médico y el doctor asignado se componen de 2 campos (id de firma + nombre): se detecta
  // el cambio por el id y se revierten ambos en conjunto.
  const isMedicoEdited = isFieldEdited("user_medicoFirma");
  const revertMedico = () => revertFields(["user_medicoFirma", "nombre_medico"]);
  const isDoctorEdited = isFieldEdited("user_doctorAsignado");
  const revertDoctor = () => revertFields(["user_doctorAsignado", "nombre_doctorAsignado"]);

  // Incrustado no se limpia el formulario al registrar: se avisa para que el contenedor muestre el nuevo estado
  const alRegistrar = embebido ? () => onGuardado?.() : handleClear;

  const handleSave = () => {
    SubmitDataService(form, token, userlogued, alRegistrar, tabla);
  };

  const handleEdit = () => {
    UpdateDataService(form, token, userlogued, alRegistrar, tabla);
  };

  // Incrustado: abre la orden recibida (datos del paciente si aún no hay registro; si ya existe, sus resultados)
  useEffect(() => {
    if (embebido) {
      VerifyTR(String(nOrdenInicial), tabla, token, setForm, selectedSede, null, { silencioso: true });
    }
  }, [embebido, nOrdenInicial, selectedSede, token, setForm]);

  const handleHemoglobinaBlur = (e) => {
    const { value } = e.target;
    if (value === "" || value === "N/A") return;

    const numero = Number(value);
    if (isNaN(numero) || numero <= 0 || numero > 25) {
      Swal.fire("Valor no válido", "La Hemoglobina debe ser un valor mayor a 0 y menor o igual a 25 g/dl", "warning");
      setForm(prev => ({ ...prev, hemoglobina: "" }));
    }
  };

  // ===== Importar resultados de Hematología desde el Excel del analizador =====
  // El Excel no identifica al paciente: se exige tener primero el N° Orden buscado y que el Nº serie del Excel
  // coincida con él. Si el registro ya existe, al confirmar se habilita la edición para reemplazar los valores.
  const inputExcelRef = useRef(null);

  const handleImportarExcel = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    try {
      const resultado = await leerExcelHematologia(archivo);

      // El Nº serie del Excel debe ser el N° Orden consultado; si no, no se carga nada.
      if (!coincideSerie(resultado.serie, form.norden)) {
        Swal.fire({
          icon: "error",
          title: "El N° Serie no coincide",
          html: `El Excel trae el N° Serie <b>${escapar(resultado.serie) || "(vacío)"}</b> y el N° Orden consultado es <b>${escapar(form.norden)}</b>.<br>Verifique que sea el archivo del paciente correcto.`,
        });
        return;
      }

      const confirmado = await confirmarImportacionHematologia({
        resultado,
        nombreArchivo: archivo.name,
        nombresPaciente: form.nombres,
        sobrescribe: form.tieneRegistro,
      });
      if (!confirmado) return;

      if (form.tieneRegistro) habilitarEdicion();
      setForm((prev) => ({ ...prev, ...resultado.valores }));
    } catch (error) {
      if (!(error instanceof ErrorArchivoExcel)) console.error("Error al importar el Excel:", error);
      Swal.fire(
        "Error",
        error instanceof ErrorArchivoExcel ? error.message : "No se pudo importar el archivo.",
        "error"
      );
    }
  };

  const abrirSelectorExcel = () => {
    if (!hayRegistroCargado) {
      Swal.fire("Paciente no cargado", "Primero busque el N° Orden del paciente y luego importe el Excel.", "warning");
      return;
    }
    inputExcelRef.current?.click();
  };

  // ===== Búsqueda con botón =====
  const executeSearch = () => {
    handleClearnotO();
    VerifyTR(form.norden, tabla, token, setForm, selectedSede, form.listExamLab);
  };

  // ===== Búsqueda con enter =====
  const handleSearch = (e) => {
    if (!e || e.key === "Enter") {
      executeSearch();
    }
  };

  const hayRegistroCargado = Boolean(form.nombres);

  const handlePrintNordenChange = (e) => {
    const value = e.target.value;
    if (!/^\d*$/.test(value)) return; // solo dígitos

    const hayDatosCargados = Boolean(form.nombres || form.tieneRegistro);
    if (hayDatosCargados && value !== form.norden) {
      setForm({ ...initialFormState, norden: value });
    } else {
      setForm((f) => ({ ...f, norden: value }));
    }
  };

  const handlePrint = () => {
    handlePrintDefault(() => {
      PrintHojaR(form.norden, token, tabla);
    });
  };

  const auditoria = buildAuditoria(form, {
    usuarioActual: userlogued,
    fechaHoraActual: getFechaHoraActual(),
  });

  // const GetTable = (nro) => {
  //   getFetch(
  //     `/api/v01/ct/laboratorio/listadoGrupoFactorSanguineo?nOrden=${nro}`,
  //     token
  //   ).then((res) => {
  //     setForm(prev => ({ ...prev, dataTabla: res || [] }));
  //   });
  // };
  const GetTable = (nro) => {
    getFetch(
      `/api/v01/ct/laboratorio/listadoGrupoFactorSanguineo?nOrden=${nro}`,
      token
    )
      .then((res) => {
        setForm(prev => ({
          ...prev,
          dataTabla: Array.isArray(res) ? res : []
        }));
      })
      .catch((err) => {
        // Si es 404, tabla vacía
        if (err?.status === 404) {
          setForm(prev => ({ ...prev, dataTabla: [] }));
        } else {
          console.error(err);
        }
      });
  };




  useEffect(() => {
    if (!form.nombres || !form.norden) return;
    GetTable(form.norden)
  }, [form.nombres]);

  useEffect(() => {
    const grupo = form.grupoSanguineo;
    const rh = (form.factorRh).replace("RH", "");
    setForm(prev => ({ ...prev, gfSangPedido: `${grupo} ${rh}`.trim() }));
  }, [form.grupoSanguineo, form.factorRh]);

  const allExams = form.listExamLab?.flatMap(s => s.items) || [];

  const passed = allExams.filter(e => e.resultado === true).length;
  const notPassed = allExams.filter(e => !e.resultado).length;


  return (
    <div className={embebido ? "space-y-3" : "max-w-full sm:max-w-[95%] xl:max-w-[90%] mx-auto space-y-3"}>
      <div className="px-4">
        <AccionesRegistroHeader
          tieneRegistro={form.tieneRegistro}
          hayRegistroCargado={hayRegistroCargado}
          edicionHabilitada={edicionHabilitada}
          onHabilitarEdicion={habilitarEdicion}
          onLimpiar={handleClear}
          mostrarLimpiar={!embebido}
        />
      </div>
      <div className={`grid grid-cols-1 gap-4 ${embebido ? "" : "lg:grid-cols-4"}`}>
        <div className={`space-y-3 px-4 ${embebido ? "" : "lg:col-span-3"}`}>
          <SectionFieldset legend="Información del Examen" className="grid grid-cols-1 xl:grid-cols-3 gap-3 lg:gap-4">
            <div className="flex gap-x-3 w-full">
              <InputTextOneLine
                label="N° Orden"
                name="norden"
                value={form.norden}
                onChange={handleChangeNumber}
                onKeyUp={handleSearch}
                disabled={embebido || hayRegistroCargado}
                labelWidth="120px"
                className="w-full"
              />
              {!embebido && <SearchButton onClick={executeSearch} className="xl:hidden" />}
            </div>
            <InputTextOneLine
              label="Fecha"
              name="fechaExamen"
              type="date"
              value={form.fechaExamen}
              onChange={handleChangeSimple}
              disabled={camposDeshabilitados}
              edited={isFieldEdited("fechaExamen")}
              onRevert={() => revertField("fechaExamen")}
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Nombre del Examen"
              name="nombreExamen"
              value={form.nombreExamen}
              disabled
              labelWidth="120px"
            />
            <ButtonsPDF
              {...form.SubirDoc ? { handleSave: () => { handleSubirArchivo(form, selectedSede, userlogued, token) } } : {}}
              {...form.SubirDoc ? { handleRead: () => { ReadArchivosForm(form, setVisualerOpen, token) } } : {}}
              handleMasivo={() => { handleSubirArchivoMasivo(form, selectedSede, userlogued, token) }}
            />
          </SectionFieldset>
          <SectionFieldset legend="Datos Personales" collapsible className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4">
            <InputTextOneLine
              label="Nombres"
              name="nombres"
              value={form.nombres}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="G.F. Sang. Pedido"
              name="gfSangPedido"
              value={form.gfSangPedido}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="DNI"
              name="dni"
              value={textoDocumento(form.dni)}
              labelWidth="120px"
              disabled
            />
            <div className="grid lg:grid-cols-2 gap-3">
              <InputTextOneLine
                label="Edad (Años)"
                name="edad"
                value={form.edad}
                disabled
                labelWidth="120px"
              />
              <InputTextOneLine
                label="Sexo"
                name="sexo"
                value={form.sexo}
                disabled
                labelWidth="120px"
              />
            </div>
            <InputTextOneLine
              label="Fecha Nacimiento"
              name="fechaNacimiento"
              value={form.fechaNacimiento}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Lugar Nacimiento"
              name="lugarNacimiento"
              value={form.lugarNacimiento}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Estado Civil"
              name="estadoCivil"
              value={form.estadoCivil}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Nivel Estudios"
              name="nivelEstudios"
              value={form.nivelEstudios}
              disabled
              labelWidth="120px"
            />
          </SectionFieldset>
          <SectionFieldset legend="Datos Laborales" collapsible className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <InputTextOneLine
              label="Empresa"
              name="empresa"
              value={form.empresa}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Contrata"
              name="contrata"
              value={form.contrata}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Ocupación"
              name="ocupacion"
              value={form.ocupacion}
              disabled
              labelWidth="120px"
            />
            <InputTextOneLine
              label="Cargo Desempeñar"
              name="cargoDesempenar"
              value={form.cargoDesempenar}
              disabled
              labelWidth="120px"
            />
          </SectionFieldset>
          {/* Contenido principal en dos columnas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Hematología */}
            <SectionFieldset legend="Hematología" className="space-y-3">
              <div className="flex justify-end gap-2">
                <input
                  ref={inputExcelRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleImportarExcel}
                />
                <button
                  type="button"
                  className="bg-emerald-600 text-white px-4 py-2 rounded-md"
                  onClick={abrirSelectorExcel}
                >
                  Importar Excel
                </button>
                {!embebido && (
                  <button
                    type="button"
                    className="bg-blue-600 text-white px-4 py-2 rounded-md"
                    onClick={() => setSubidaMasivaAbierta(true)}
                  >
                    Subida masiva
                  </button>
                )}
                <button
                  type="button"
                  disabled={camposDeshabilitados}
                  className="bg-red-600 text-white px-4 py-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => {
                    const text = form.vsg == "N/A" ? "" : "N/A";
                    setForm(prev => ({
                      ...prev,
                      vsg: text,
                      leucocitos: text,
                      hematies: text,
                      plaquetas: text,
                      neutrofilos: text,
                      abastonados: text,
                      segmentados: text,
                      monocitos: text,
                      eosinofilos: text,
                      basofilos: text,
                      linfocitos: text,
                      creatinina: text,
                    }))
                  }}
                >
                  N/A
                </button>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <InputsRadioGroup
                    label="Grupo Sanguíneo"
                    name="grupoSanguineo"
                    value={form.grupoSanguineo}
                    options={[{ label: "O", value: "O" }, { label: "A", value: "A" }, { label: "B", value: "B" }, { label: "AB", value: "AB" }]}
                    labelWidth="120px"
                    onChange={handleRadioButton}
                    allowUncheck
                    disabled={camposDeshabilitados}
                    edited={isFieldEdited("grupoSanguineo")}
                    onRevert={() => revertField("grupoSanguineo")}
                  />
                  <InputsRadioGroup
                    label="Factor Rh"
                    name="factorRh"
                    options={[{ label: "Rh(+)", value: "RH(+)" }, { label: "Rh(-)", value: "RH(-)" }]}
                    value={form.factorRh}
                    labelWidth="120px"
                    className="mb-4"
                    onChange={handleRadioButton}
                    allowUncheck
                    disabled={camposDeshabilitados}
                    edited={isFieldEdited("factorRh")}
                    onRevert={() => revertField("factorRh")}
                  />
                  {[
                    ["Hemoglobina", "g/dl"],
                    ["Hematocrito", "%"],
                    ["Vsg", "mm/Hora"],
                    ["Leucocitos", "mm³"],
                    ["Hematies", "mm³"],
                    ["Plaquetas", "mm³"],
                  ].map(([key, unit]) => (
                    <InputTextOneLine
                      label={`${key} (${unit})`}
                      key={key}
                      name={key.toLowerCase()}
                      value={form[key.toLowerCase()]}
                      labelWidth="120px"
                      onChange={handleChange}
                      onKeyUp={handleFocusNext}
                      onBlur={key === "Hemoglobina" ? handleHemoglobinaBlur : undefined}
                      disabled={camposDeshabilitados}
                      edited={isFieldEdited(key.toLowerCase())}
                      onRevert={() => revertField(key.toLowerCase())}
                    />
                  ))}
                </div>
                <div className="space-y-3 mt-20">
                  {[
                    ["Neutrofilos", "%"],
                    ["Abastonados", "%"],
                    ["Segmentados", "%"],
                    ["Monocitos", "%"],
                    ["Eosinofilos", "%"],
                    ["Basofilos", "%"],
                    ["Linfocitos", "%"],
                  ].map(([key, unit]) => (
                    <InputTextOneLine
                      label={`${key} (${unit})`}
                      key={key}
                      name={key.toLowerCase()}
                      value={form[key.toLowerCase()]}
                      labelWidth="120px"
                      onChange={handleChange}
                      onKeyUp={(e) => { handleFocusNext(e, key == "Linfocitos" ? "glucosa" : "") }}
                      disabled={camposDeshabilitados}
                      edited={isFieldEdited(key.toLowerCase())}
                      onRevert={() => revertField(key.toLowerCase())}
                    />
                  ))}
                </div>
              </div>
            </SectionFieldset>
            <div className="space-y-3">
              {/* Reacciones Serológicas */}
              <SectionFieldset legend="Reacciones Serológicas" className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {["rpr", "vih"].map(item => (
                  <div className="space-y-3" key={item}>
                    <InputTextOneLine
                      label={item.toUpperCase()}
                      name={item}
                      value={form[item]}
                      disabled
                    />
                    <div className="flex justify-center">
                      <InputsRadioGroup
                        name={item}
                        value={form[item]}
                        options={[
                          { label: '+', value: 'POSITIVO' },
                          { label: '-', value: 'NEGATIVO' },
                          { label: 'N/A', value: 'N/A' }
                        ]}
                        onChange={handleRadioButton}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item)}
                        onRevert={() => revertField(item)}
                      />
                    </div>
                  </div>
                ))}
              </SectionFieldset>
              {/* Bioquímica */}
              <SectionFieldset legend="Bioquímica" className="space-y-3">
                <div className="grid md:grid-cols-2 gap-4">
                  <InputTextOneLine
                    label="Glucosa (mg/dl)"
                    name="glucosa"
                    value={form.glucosa}
                    labelWidth="120px"
                    onChange={handleChange}
                    onKeyUp={(e) => { handleFocusNext(e, "creatinina") }}
                    disabled={camposDeshabilitados}
                    edited={isFieldEdited("glucosa")}
                    onRevert={() => revertField("glucosa")}
                  />
                  <div className="flex gap-4 items-center">
                    <InputCheckbox
                      label="N/A"
                      checked={form.glucosa === "N/A"}
                      onChange={e => setForm(f => ({ ...f, glucosa: e.target.checked ? "N/A" : "" }))}
                      disabled={camposDeshabilitados}
                    />
                    <span className="ml-6 text-gray-600 font-medium">
                      Valores normales 70 - 110 mg/dl
                    </span>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <InputTextOneLine
                    label="Creatinina (mg/dl)"
                    name="creatinina"
                    value={form.creatinina}
                    labelWidth="120px"
                    onChange={handleChange}
                    onKeyUp={(e) => { handleFocusNext(e, "densidad") }}
                    disabled={camposDeshabilitados}
                    edited={isFieldEdited("creatinina")}
                    onRevert={() => revertField("creatinina")}
                  />
                  <div className="flex gap-4 items-center">
                    <InputCheckbox
                      label="N/A"
                      checked={form.creatinina === "N/A"}
                      onChange={e => setForm(f => ({ ...f, creatinina: e.target.checked ? "N/A" : "" }))}
                      disabled={camposDeshabilitados}
                    />
                    <span className="ml-6 text-gray-600 font-medium">
                      Valores normales 0.8 - 1.4 mg/dl
                    </span>
                  </div>
                </div>
              </SectionFieldset>

              {/* Registros anteriores */}
              <SectionFieldset legend="Registros anteriores" className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full  border border-gray-300 rounded-lg overflow-hidden">
                    <thead>
                      <tr className=" text-center">
                        <th className="border px-2 py-1">Fecha Lab</th>
                        <th className="border px-2 py-1">Grupo</th>
                        <th className="border px-2 py-1">RH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {form.dataTabla.length === 0 ? (
                        <tr>
                          <td className="border border-gray-300 px-2 py-1 text-center" colSpan={3}>
                            Sin Datos...
                          </td>
                        </tr>
                      ) : (
                        form.dataTabla.map((row, i) => (
                          <tr key={i} className="text-center">
                            <td className="font-bold border-b border-gray-200 py-1 ">{row.fechaLab}</td>
                            <td className="border-b border-gray-200 py-1 ">{row.grupoSanguineo}</td>
                            <td className="border-b border-gray-200 py-1 ">{row.factorRh}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </SectionFieldset>
            </div>

          </div>

          {/*Examen de Orina */}
          <SectionFieldset legend="Examen de Orina" className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-6 flex flex-col">
                <SectionFieldset legend="Examen Físico" className="space-y-4 flex-1">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={camposDeshabilitados}
                      className="bg-red-600 text-white px-4 py-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => {
                        setForm(prev => ({
                          ...prev,
                          color: form.color == "N/A" ? "AMARILLO CLARO" : "N/A",
                          aspecto: form.color == "N/A" ? "TRANSPARENTE" : "N/A",
                          densidad: form.color == "N/A" ? "" : "N/A",
                          ph: form.color == "N/A" ? "" : "N/A",

                          nitritos: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          proteinas: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          cetonas: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          leucocitosExamenQuimico: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          acAscorbico: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          urobilinogeno: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          bilirrubina: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          glucosaExamenQuimico: form.color == "N/A" ? "NEGATIVO" : "N/A",
                          sangre: form.color == "N/A" ? "NEGATIVO" : "N/A",

                          leucocitosSedimentoUnitario: form.color == "N/A" ? "0-1" : "N/A",
                          hematiesSedimentoUnitario: form.color == "N/A" ? "0-0" : "N/A",
                          celEpiteliales: form.color == "N/A" ? "ESCASAS" : "N/A",
                          cristales: form.color == "N/A" ? "NO SE OBSERVAN" : "N/A",
                          cilindros: form.color == "N/A" ? "NO SE OBSERVAN" : "N/A",
                          bacterias: form.color == "N/A" ? "NO SE OBSERVAN" : "N/A",
                          gramSc: form.color == "N/A" ? "NO SE OBSERVAN" : "N/A",
                          otros: form.color == "N/A" ? "NO SE OBSERVAN" : "N/A",

                          cocaina: form.color == "N/A" ? "" : "N/A",
                          marihuana: form.color == "N/A" ? "" : "N/A",
                        }))
                      }}
                    >
                      No Aplica
                    </button>
                  </div>
                  <div className="grid xl:grid-cols-2 gap-4">
                    <div className="flex items-center gap-4">
                      <label className="font-semibold min-w-[100px] max-w-[100px]">Color :</label>
                      <select
                        name="color"
                        value={form.color}
                        disabled={camposDeshabilitados}
                        className={`border rounded p-1 w-full ${camposDeshabilitados ? "bg-gray-300" : ""} ${isFieldEdited("color") ? "border-orange-400 bg-orange-100" : ""}`}
                        onChange={handleChange}
                      >
                        <option>N/A</option>
                        <option>AMARILLO CLARO</option>
                        <option>AMARILLO PAJIZO</option>
                        <option>AMARILLO AMBAR</option>
                        <option>AMBAR</option>
                        <option>INCOLORO</option>
                        <option>MEDICAMENTOSO</option>
                        <option>SANGUINOLENTO</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="font-semibold min-w-[100px] max-w-[100px]">Aspecto:</label>
                      <select
                        name="aspecto"
                        value={form.aspecto}
                        disabled={camposDeshabilitados}
                        className={`border rounded p-1 w-full ${camposDeshabilitados ? "bg-gray-300" : ""} ${isFieldEdited("aspecto") ? "border-orange-400 bg-orange-100" : ""}`}
                        onChange={handleChange}
                      >
                        <option>N/A</option>
                        <option>LIGERAMENTE TURBIO</option>
                        <option>TRANSPARENTE</option>
                        <option>TURBIO</option>
                      </select>
                    </div>
                    <InputTextOneLine
                      label="Densidad"
                      name="densidad"
                      value={form.densidad}
                      labelWidth="100px"
                      onChange={handleChange}
                      onKeyUp={(e) => { handleFocusNext(e, "ph") }}
                      disabled={camposDeshabilitados}
                      edited={isFieldEdited("densidad")}
                      onRevert={() => revertField("densidad")}
                    />
                    <InputTextOneLine
                      label="PH"
                      name="ph"
                      value={form.ph}
                      labelWidth="100px"
                      onChange={handleChange}
                      onKeyUp={(e) => { handleFocusNext(e, "cocaina") }}
                      disabled={camposDeshabilitados}
                      edited={isFieldEdited("ph")}
                      onRevert={() => revertField("ph")}
                    />
                  </div>
                </SectionFieldset>

                <SectionFieldset legend="Sedimento Urinario" className="space-y-2 grid xl:grid-cols-2 gap-x-4">
                  <div className="grid gap-y-2">
                    {[
                      { label: 'Leucocitos (x campos)', key: 'leucocitosSedimentoUnitario' },
                      { label: 'CelEpiteliales', key: 'celEpiteliales' },
                      { label: 'Cilindros', key: 'cilindros' },
                      { label: 'Gram S/C', key: 'gramSc' },
                    ].map((item) => (
                      <InputTextOneLine
                        label={item.label}
                        name={item.key}
                        key={item.key}
                        value={form[item.key]}
                        onChange={handleChange}
                        onKeyUp={handleFocusNext}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item.key)}
                        onRevert={() => revertField(item.key)}
                      />
                    ))}
                  </div>
                  <div className="grid gap-y-2">
                    {[
                      { label: 'Hematies (x campos)', key: 'hematiesSedimentoUnitario' },
                      { label: 'Cristales', key: 'cristales' },
                      { label: 'Bacterias', key: 'bacterias' },
                      { label: 'Otros', key: 'otros' },
                    ].map((item) => (
                      <InputTextOneLine
                        label={item.label}
                        name={item.key}
                        key={item.key}
                        value={form[item.key]}
                        onChange={handleChange}
                        onKeyUp={handleFocusNext}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item.key)}
                        onRevert={() => revertField(item.key)}
                      />
                    ))}
                  </div>
                </SectionFieldset>
              </div>
              <div className="space-y-6 flex flex-col">
                <SectionFieldset legend="Examen Químico" className="grid xl:grid-cols-2 gap-y-2 xl:gap-y-0 gap-x-4">
                  <div className="grid gap-y-2 ">
                    {[
                      { label: 'Nitritos', key: 'nitritos' },
                      { label: 'Cetonas', key: 'cetonas' },
                      { label: 'Ác. Ascórbico', key: 'acAscorbico' },
                      { label: 'Bilirrubina', key: 'bilirrubina' },
                      { label: 'Sangre', key: 'sangre' },
                    ].map((item) => (
                      <InputTextOneLine
                        label={item.label}
                        name={item.key}
                        key={item.key}
                        value={form[item.key]}
                        onChange={handleChange}
                        onKeyUp={handleFocusNext}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item.key)}
                        onRevert={() => revertField(item.key)}
                      />
                    ))}
                  </div>
                  <div className="flex flex-col gap-y-2 ">
                    {[
                      { label: 'Proteínas', key: 'proteinas' },
                      { label: 'Leucocitos', key: 'leucocitosExamenQuimico' },
                      { label: 'Urobilinógeno', key: 'urobilinogeno' },
                      { label: 'Glucosa', key: 'glucosaExamenQuimico' },

                    ].map((item) => (
                      <InputTextOneLine
                        label={item.label}
                        name={item.key}
                        key={item.key}
                        value={form[item.key]}
                        onChange={handleChange}
                        onKeyUp={handleFocusNext}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item.key)}
                        onRevert={() => revertField(item.key)}
                      />
                    ))}
                  </div>
                </SectionFieldset>

                <SectionFieldset legend="Drogas" className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {[
                    { label: 'Cocaína', key: 'cocaina' },
                    { label: 'Marihuana', key: 'marihuana' }
                  ].map(item => (
                    <div className="space-y-3" key={item.key}>
                      <InputTextOneLine
                        label={item.label}
                        name={item.key}
                        value={form[item.key]}
                        onChange={handleChange}
                        onKeyUp={(e) => { handleFocusNext(e, item.key == "cocaina" ? "marihuana" : "") }}
                        disabled={camposDeshabilitados}
                        edited={isFieldEdited(item.key)}
                        onRevert={() => revertField(item.key)}
                      />
                      <div className="flex justify-center">
                        <InputsRadioGroup
                          name={item.key}
                          value={form[item.key]}
                          options={[
                            { label: 'POSITIVO', value: 'POSITIVO' },
                            { label: 'NEGATIVO', value: 'NEGATIVO' },
                            { label: 'N/A', value: 'N/A' }
                          ]}
                          onChange={handleRadioButton}
                          disabled={camposDeshabilitados}
                          edited={isFieldEdited(item.key)}
                          onRevert={() => revertField(item.key)}
                        />
                      </div>
                    </div>
                  ))}
                </SectionFieldset>
              </div>
            </div>

            <SectionFieldset legend="Conclusiones" className="space-y-4">
              <InputTextArea
                label="Observaciones"
                name="observaciones"
                value={form.observaciones}
                rows={4}
                onChange={handleChange}
                disabled={camposDeshabilitados}
                edited={isFieldEdited("observaciones")}
                onRevert={() => revertField("observaciones")}
              />
              <div className="bg-green-200 p-3 rounded-xl col-span-3">
                <CIE10List
                  value={form.observacionesCie10}
                  fieldName="observacionesCie10"
                  label="Observaciones CIE10"
                  token={token}
                  setForm={setForm}
                  disabled={camposDeshabilitados}
                />
              </div>
              <InputTextArea
                label="Notas Para Doctor"
                name="notasDoctor"
                value={form.notasDoctor}
                rows={4}
                onChange={handleChange}
                disabled={camposDeshabilitados}
                edited={isFieldEdited("notasDoctor")}
                onRevert={() => revertField("notasDoctor")}
              />
              <EmpleadoComboBox
                value={form.nombre_medico}
                label="Especialista"
                form={form}
                onChange={handleChangeSimple}
                disabled={camposDeshabilitados}
                edited={isMedicoEdited}
                onRevert={revertMedico}
              />
              <EmpleadoComboBox
                value={form.nombre_doctorAsignado}
                label="Doctor Asignado"
                form={form}
                onChange={handleChangeSimple}
                nameField="nombre_doctorAsignado"
                idField="user_doctorAsignado"
                disabled={camposDeshabilitados}
                edited={isDoctorEdited}
                onRevert={revertDoctor}
              />
            </SectionFieldset>
          </SectionFieldset>

          {/* ===== SECCIÓN: AUDITORÍA DEL REGISTRO ===== */}
          {hayRegistroCargado && (
            <AuditoriaRegistro
              mostrarEdicion={form.tieneRegistro}
              fechaCreacion={auditoria.fechaCreacion}
              fechaEdicion={auditoria.fechaActualizacion}
              usuarioRegistro={auditoria.usuarioRegistro}
              usuarioEdicion={auditoria.usuarioActualizacion}
            />
          )}

          {!embebido && (
            <ModalSubidaMasivaHematologia
              isOpen={subidaMasivaAbierta}
              onRequestClose={() => setSubidaMasivaAbierta(false)}
              token={token}
              usuario={userlogued}
            />
          )}

          {visualerOpen && (
            <div className="fixed top-0 left-0 w-full h-full flex justify-center items-center bg-gray-800 bg-opacity-50 z-50">
              <div className="bg-white rounded-lg overflow-hidden overflow-y-auto shadow-xl w-[700px] h-[auto] max-h-[90%]">
                <div className="px-4 py-2 naranjabackgroud flex justify-between">
                  <h2 className="text-lg font-bold color-blanco">{visualerOpen.nombreArchivo}</h2>
                  <button onClick={() => setVisualerOpen(null)} className="text-xl text-white" style={{ fontSize: '23px' }}>×</button>
                </div>
                <div className="px-6 py-4  overflow-y-auto flex h-auto justify-center items-center">
                  <iframe src={`https://docs.google.com/gview?url=${encodeURIComponent(`${visualerOpen.mensaje}`)}&embedded=true`} type="application/pdf" className="h-[500px] w-[500px] max-w-full" />
                </div>
                <div className="flex justify-center">
                  <a href={visualerOpen.mensaje} download={visualerOpen.nombreArchivo} className="azul-btn font-bold py-2 px-4 rounded mb-4">
                    <FontAwesomeIcon icon={faDownload} className="mr-2" /> Descargar
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* ===== BOTONES DE ACCIÓN ===== */}
          <BotonesForm
            form={form}
            handleChangeNumberDecimals={handleChangeNumberDecimals}
            onNordenChange={handlePrintNordenChange}
            handleSave={form.tieneRegistro && edicionHabilitada ? handleEdit : handleSave}
            saveLabel={form.tieneRegistro && edicionHabilitada ? "Guardar Cambios" : "Guardar"}
            handleEdit={habilitarEdicion}
            handleClear={handleClear}
            handlePrint={handlePrint}
            hideSave={form.tieneRegistro && !edicionHabilitada}
            hideEdit={!form.tieneRegistro || edicionHabilitada}
            hideClear={embebido}
            hidePrint={embebido}
          />
        </div>

        {/* Checklist de exámenes de la orden (no va incrustado: la barra lateral de Auditoría ya lo muestra) */}
        {!embebido && (
          <div className="lg:col-span-1">
            <div className="flex-1 space-y-3">
  
  
              <div className="w-full flex  justify-between items-center px-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="showPassed"
                    checked={showOnlyPassed}
                    onChange={(e) => setShowOnlyPassed(e.target.checked)}
                    disabled={!form.nombres}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <label htmlFor="showPassed" className={`text-sm font-medium ${!form.nombres ? 'text-gray-400' : 'text-gray-700'} cursor-pointer select-none`}>
                    Exámenes Pasados
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-sm font-bold text-red-700 bg-red-100 px-3 py-1 rounded-full">
                    No pasados: <span className="text-red-600 ml-1">{notPassed}</span>
                  </div>
                  <div className="text-sm font-bold text-green-700 bg-green-100 px-3 py-1 rounded-full">
                    Pasados: <span className="text-green-600 ml-1">{passed}</span>
                  </div>
                </div>
              </div>
  
  
              {form.listExamLab?.map(
                section => {
                  const visibleItems = (section.items || []).filter(item =>
                    showOnlyPassed ? item.resultado : true
                  );
  
                  if (visibleItems.length === 0) return null;
  
                  return (
                    <SectionFieldset key={section.title} legend={section.title} className={"!px-0"}>
                      {(section.items || []).map((item, index) => {
                        const estado = Array.isArray(item.resultado)
                          ? item.resultado.length > 0
                            ? "PASO"
                            : "NO TIENE"
                          : item.resultado === true
                            ? "PASO"
                            : "NO PASO";
                        if (showOnlyPassed && !item.resultado) return null;
  
                        let cardClass = "break-inside-avoid mb-2 flex justify-between items-center border-2 p-3 mx-3 rounded-md shadow-sm gap-2 h-20 transition-all duration-200";
  
                        if (!item.resultado) {
                          // NO PASO -> ROJO FUERTE
                          cardClass += " bg-red-200 border-red-400 cursor-not-allowed opacity-90";
                        } else {
                          // SI PASO -> POINTER
                          cardClass += " bg-green-200 border-green-500 ";
                        }
                        return (
                          <div key={`${item.label}-${index}`} className="mb-3">
                            {/* 🔸 Items */}
                            <div className={`${cardClass} onClick ${cardClass}`} key={index}>
                              <InputTextOneLine
                                label={item.label}
                                name={item.name}
                                value={estado}
                                inputClassName={`text-center font-bold bg-transparent border-0 ${estado == "PASO" ? "text-green-600" : estado === "NO PASO" ? "text-red-700" : "text-gray-500"}`}
                                disabled
                                labelWidth="160px"
                              />
  
                            </div>
                          </div>
                        );
                      })}
                    </SectionFieldset>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
