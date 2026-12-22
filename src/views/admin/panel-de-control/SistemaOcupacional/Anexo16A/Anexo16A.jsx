import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBroom,
  faPrint,
  faSave,
  faUpload,
} from "@fortawesome/free-solid-svg-icons";
import {
  InputCheckbox,
  InputsBooleanRadioGroup,
  InputTextOneLine,
  InputTextArea,
  CIE10List,
  InputTextAreaUpper,
} from "../../../../components/reusableComponents/ResusableComponents";
import { useSessionData } from "../../../../hooks/useSessionData";
import { getToday } from "../../../../utils/helpers";
import { useForm } from "../../../../hooks/useForm";
import { PrintHojaR, SubmitDataService, TABLA_ANEXO16A, VerifyTR } from "./Anexo16AController";
import Swal from "sweetalert2";
import EmpleadoComboBox from "../../../../components/reusableComponents/EmpleadoComboBox";
import { getAnexo16AInitialFormState } from "./anexo16aFormDefaults";
import { esEmpresaMarsa } from "../../../../utils/declaracionJuradaSaludUtils";
import CargaMasivaAnexo16A from "./CargaMasivaAnexo16A/CargaMasivaAnexo16A";

const tabla = TABLA_ANEXO16A;

// Con `nOrdenInicial` el formulario va incrustado (p. ej. Auditoría de Protocolos): carga esa orden al abrir,
// no guarda su borrador y avisa con `onGuardado` al registrar o actualizar el Anexo 16A.
export default function Anexo16A({ nOrdenInicial, onGuardado }) {
  const embebido = Boolean(nOrdenInicial);
  const today = getToday();
  const { token, userlogued, selectedSede, datosFooter, userName, userDireccion } = useSessionData();

  const initialFormState = {
    ...getAnexo16AInitialFormState({ today, userlogued, userName, userDireccion }),
    norden: embebido ? String(nOrdenInicial) : "",
  };

  const [modalCargaMasiva, setModalCargaMasiva] = useState(false);

  const {
    form,
    setForm,
    handleChange,
    handleChangeNumber,
    handleRadioButtonBoolean,
    handleChangeSimple,
    handleClear,
    handleClearnotO,
    handlePrintDefault,
  } = useForm(initialFormState, { storageKey: embebido ? undefined : "anexo_16a" });

  // Incrustado no se limpia el formulario al registrar: se avisa para que el contenedor muestre el nuevo estado
  const alRegistrar = embebido ? () => onGuardado?.() : handleClear;

  const handleSave = () => {
    if (form.apto === undefined) {
      Swal.fire("Alerta", "Por favor, marque si es apto.", "warning")
      return;
    }
    SubmitDataService(form, token, userlogued, alRegistrar, tabla, datosFooter);
  };

  // Incrustado: abre la orden recibida (datos del paciente si aún no hay Anexo 16A; si ya existe, sus resultados)
  useEffect(() => {
    if (embebido) {
      VerifyTR(String(nOrdenInicial), tabla, token, setForm, selectedSede, { silencioso: true });
    }
  }, [embebido, nOrdenInicial, selectedSede, token, setForm]);

  const handleSearch = (e) => {
    if (e.key === "Enter") {
      handleClearnotO();
      VerifyTR(form.norden, tabla, token, setForm, selectedSede);
    }
  };
  const handlePrint = () => {
    handlePrintDefault(() => {
      PrintHojaR(form.norden, token, tabla, datosFooter);
    });
  };

  // Solo MARSA: la lista «presenta o ha presentado en los 6 últimos meses» empieza con «Anemia o policitemia»
  const esMarsa = esEmpresaMarsa(form?.empresa);

  // Textos específicos para cada checkbox
  const checkboxTexts = {
    corregirAgudeza: "Corregir Agudeza Visual".toUpperCase(),
    obesidadDieta: "Obesidad I. Dieta Hipocalórica y Ejercicios".toUpperCase(),
    diabetesControlado: "D m II controlado, tto con:.....".toUpperCase(),
    sobrepeso: "Sobrepeso. Dieta Hipocalórica y Ejercicios".toUpperCase(),
    htaControlada: "HTA Controlada, en tto con:...".toUpperCase(),
    lentesCorrectivos: "Uso de Lentes Correct. Lectura de Cerca".toUpperCase(),
  };

  // Handler personalizado para checkboxes que actualiza observaciones
  const handleCheckBoxChangeWithObservations = (e) => {
    const { name, checked } = e.target;
    const textoAsociado = checkboxTexts[name];

    setForm((prevForm) => {
      // Actualizar el estado del checkbox
      const newForm = { ...prevForm, [name]: checked };

      // Obtener observaciones actuales y convertir a array de líneas
      const observacionesActuales = (prevForm.observaciones || "").split("\n").filter(line => line.trim() !== "");

      if (checked) {
        // Si se marca el checkbox, agregar el texto si no existe
        if (textoAsociado && !observacionesActuales.includes(textoAsociado)) {
          observacionesActuales.push(textoAsociado);
        }
      } else {
        // Si se desmarca el checkbox, eliminar el texto asociado
        const index = observacionesActuales.indexOf(textoAsociado);
        if (index > -1) {
          observacionesActuales.splice(index, 1);
        }
      }

      // Actualizar las observaciones
      newForm.observaciones = observacionesActuales.join("\n");

      return newForm;
    });
  };
  return (
    <div className="p-4" style={{ fontSize: "10px" }}>
      {/* Layout principal con grid de 2 columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-4">
        {/* Columna principal (izquierda) - 3/4 del ancho */}
        <div className="lg:col-span-3 space-y-4">
          {/* Encabezado */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <InputTextOneLine
                label="N° Orden"
                name="norden"
                value={form?.norden}
                onKeyUp={handleSearch}
                onChange={handleChangeNumber}
                disabled={embebido}
                labelWidth="80px"
              />
              <InputTextOneLine
                label="Fecha"
                name="fechaExam"
                type="date"
                value={form?.fechaExam}
                onChange={handleChangeSimple}
                labelWidth="60px"
              />
              <div className="flex items-center gap-4">
                <span className="font-semibold text-gray-700">Apto/Inapto:</span>
                <InputsBooleanRadioGroup
                  name="apto"
                  value={form?.apto}
                  onChange={handleRadioButtonBoolean}
                  trueLabel="Apto"
                  falseLabel="Inapto"
                />
              </div>
              <InputTextOneLine
                label="Actividad a Realizar"
                name="actividadRealizar"
                value={form?.actividadRealizar}
                disabled
                labelWidth="120px"
              />
            </div>
          </div>

          {/* Información del Paciente */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <h4 className="font-semibold text-gray-800 mb-3">Información del Paciente</h4>
            <div className="space-y-3">
              {/* Fila 1: Nombres y Fecha de Nacimiento */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <InputTextOneLine label="Nombres y Apellidos" name="nombres" value={form?.nombres} disabled labelWidth="140px" />
                <InputTextOneLine label="Fecha de Nacimiento" name="fechaNac" value={form?.fechaNac} disabled labelWidth="140px" />
              </div>
              {/* Fila 2: DNI, Sexo y Edad */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                <InputTextOneLine label="DNI" name="dni" value={form?.dni} disabled labelWidth="60px" />
                <InputTextOneLine label="Sexo" name="sexo" value={form?.sexo} disabled labelWidth="50px" />
                <InputTextOneLine label="Edad" name="edad" value={form?.edad} disabled labelWidth="50px" />
              </div>
            </div>
          </div>
          {/* Empresa Contratista */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <InputTextOneLine label="Emp. Contratista" name="contrata" value={form?.contrata} disabled />
              <InputTextOneLine label="Empresa" name="empresa" value={form?.empresa} disabled />
            </div>
          </div>
          {/* Funciones Vitales */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">F.C:</label>
                <InputTextOneLine name="fc" value={form?.fc} disabled />
                <span className="text-gray-500">x min.</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">P.A:</label>
                <InputTextOneLine name="pa" value={form?.pa} disabled />
                <span className="text-gray-500">mmHg.</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">F.R:</label>
                <InputTextOneLine name="fr" value={form?.fr} disabled />
                <span className="text-gray-500">x min.</span>
              </div>
              <div className="flex items-center gap-2">
                <label className={`font-semibold text-gray-700 min-w-[30px] ${form?.imcRed ? 'text-red-500' : ''}`}>IMC:</label>
                <InputTextOneLine name="imc" value={form?.imc} disabled />
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">Sat. O2:</label>
                <InputTextOneLine name="satO2" value={form?.satO2} disabled />
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">T°:</label>
                <InputTextOneLine name="temperatura" value={form?.temperatura} disabled />
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">Peso:</label>
                <InputTextOneLine name="peso" value={form?.peso} disabled />
                <span className="text-gray-500">kg.</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 min-w-[30px]">Talla:</label>
                <InputTextOneLine name="talla" value={form?.talla} disabled />
                <span className="text-gray-500">m.</span>
              </div>
            </div>
          </div>

          {/* Médico */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <EmpleadoComboBox
              value={form.nombre_medico}
              form={form}
              onChange={handleChangeSimple}
            />
          </div>

          {/* Antecedentes Médicos */}
          <div className="bg-white border border-gray-200 rounded-lg p-3">
            <h4 className="font-semibold text-gray-800 mb-3">El/la presenta o ha presentado en los 6 últimos meses</h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Columna Izquierda */}
              <div className="space-y-2">
                {/* Solo MARSA: primera pregunta de la lista */}
                {esMarsa && (
                  <div className="flex items-center justify-between">
                    <span>Anemia o policitemia</span>
                    <InputsBooleanRadioGroup
                      name="anemiaPolicitemia"
                      value={form?.anemiaPolicitemia ?? false}
                      onChange={handleRadioButtonBoolean}
                    />
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span >Cirugía Mayor Reciente</span>
                  <InputsBooleanRadioGroup
                    name="cirugiaMayor"
                    value={form?.cirugiaMayor}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span  >Desórdenes de la coagulación, trombosis, etc</span>
                  <InputsBooleanRadioGroup
                    name="desordenesCoagulacion"
                    value={form?.desordenesCoagulacion}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span >Diabetes Mellitus</span>
                  <InputsBooleanRadioGroup
                    name="diabetes"
                    value={form?.diabetes}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className={`${form?.hipertensionRed ? 'text-red-500' : ''}`}>Hipertensión Arterial</span>
                  <InputsBooleanRadioGroup
                    name="hipertension"
                    value={form?.hipertension}
                    onChange={(e, value) => { if (value == false) setForm(prev => ({ ...prev, hipertensionRed: false })); handleRadioButtonBoolean(e, value) }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span  >Embarazo</span>
                  <InputsBooleanRadioGroup
                    name="embarazo"
                    value={form?.embarazo}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <InputTextOneLine label="FUR" name="furDescripcion" value={form?.furDescripcion} onChange={handleChange} />
                <div className="flex items-center justify-between">
                  <span>Problemas Neurológicos: Epilepsia, vértigo, etc</span>
                  <InputsBooleanRadioGroup
                    name="problemasNeurologicos"
                    value={form?.problemasNeurologicos}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span  >Infecciones recientes (especialmente oídos, nariz, garganta)</span>
                  <InputsBooleanRadioGroup
                    name="infeccionesRecientes"
                    value={form?.infeccionesRecientes}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
              </div>

              {/* Columna Derecha */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`${form?.obesidadMorbidaRed ? 'text-red-500' : ''}`}>Obesidad Mórbida (IMC mayor a 35 m/Kg 2)</span>
                  <InputsBooleanRadioGroup
                    name="obesidadMorbida"
                    value={form?.obesidadMorbida}
                    onChange={(e, value) => { if (value == false) setForm(prev => ({ ...prev, obesidadMorbidaRed: false })); handleRadioButtonBoolean(e, value) }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span >Problemas Cardiacos: marca pasos, coronariopatías, etc</span>
                  <InputsBooleanRadioGroup
                    name="problemasCardiacos"
                    value={form?.problemasCardiacos}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span  >Problemas respiratorios: Asma, EPOC etc</span>
                  <InputsBooleanRadioGroup
                    name="problemasRespiratorios"
                    value={form?.problemasRespiratorios}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className={`${form?.problemasOftalmologicosRed ? 'text-red-500' : ''}`}>Problemas Oftalmológicos: Retinopatía, glaucoma, etc</span>
                  <InputsBooleanRadioGroup
                    name="problemasOftalmologicos"
                    value={form?.problemasOftalmologicos}
                    onChange={(e, value) => { if (value == false) setForm(prev => ({ ...prev, problemasOftalmologicosRed: false })); handleRadioButtonBoolean(e, value) }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span >Problemas Digestivos: Úlcera péptica, hepatitis, etc</span>
                  <InputsBooleanRadioGroup
                    name="problemasDigestivos"
                    value={form?.problemasDigestivos}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Apnea del Sueño</span>
                  <InputsBooleanRadioGroup
                    name="apneaSueño"
                    value={form?.apneaSueño}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span >Otra condición Médica Importante</span>
                  <InputsBooleanRadioGroup
                    name="otraCondicion"
                    value={form?.otraCondicion}
                    onChange={handleRadioButtonBoolean}
                  />
                </div>
                {/* Solo MARSA: mal de altura */}
                {esMarsa && (
                  <>
                    <div className="flex items-center justify-between">
                      <span>¿Alguna vez te han diagnosticado mal de altura?</span>
                      <InputsBooleanRadioGroup
                        name="diagnosticoMalAltura"
                        value={form?.diagnosticoMalAltura ?? false}
                        onChange={(e, value) => {
                          if (value == false)
                            setForm(prev => ({ ...prev, detalleMalAltura: "" }));
                          handleRadioButtonBoolean(e, value)
                        }}
                      />
                    </div>
                    <span className="block text-gray-500">
                      Si la respuesta es «SI», indique la fecha, lugar y altitud donde fue diagnosticado.
                    </span>
                    <InputTextOneLine
                      label="Detalle"
                      name="detalleMalAltura"
                      value={form?.detalleMalAltura ?? ""}
                      onChange={handleChange}
                      disabled={!form?.diagnosticoMalAltura}
                    />
                    <span className="block">
                      Fecha del último viaje a una zona de altitud mayor a 2500 msnm
                    </span>
                    <InputTextOneLine
                      label="Fecha"
                      name="fechaUltimoViajeAltura"
                      type="date"
                      value={form?.fechaUltimoViajeAltura ?? ""}
                      onChange={handleChangeSimple}
                    />
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span >Alergias</span>
                  <InputsBooleanRadioGroup
                    name="alergias"
                    value={form?.alergias} onChange={handleRadioButtonBoolean}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span  >Uso de Medicación Actual</span>
                  <InputsBooleanRadioGroup
                    name="usoMedicacion"
                    value={form?.usoMedicacion}
                    onChange={(e, value) => {
                      if (value == false)
                        setForm(prev => ({ ...prev, medicacionActual: "" }));
                      handleRadioButtonBoolean(e, value)
                    }}
                  />
                </div>
                <InputTextOneLine label="Medicación Actual" name="medicacionActual" value={form?.medicacionActual} onChange={handleChange} disabled={!form.usoMedicacion} />

              </div>
            </div>
          </div>

          {/* Solo MARSA: instalaciones para las que es apto (una sola opción; se puede desmarcar) */}
          {esMarsa && (
            <div className="bg-white border border-gray-200 rounded-lg p-3">
              <h4 className="font-semibold text-gray-800 mb-3">
                Por el presente, certifico que él/ella se encuentra APTO/A para visitar:
              </h4>
              <div className="space-y-2">
                {[
                  { valor: "ALTURA_Y_NIVEL_MAR", texto: "Las instalaciones de MARSA en altura geográfica (3500 msnm) y a nivel del mar" },
                  { valor: "SOLO_NIVEL_MAR", texto: "Las instalaciones de MARSA sólo a nivel del mar" },
                ].map(({ valor, texto }) => (
                  <InputCheckbox
                    key={valor}
                    label={texto}
                    name="aptoInstalacionesMarsa"
                    checked={form?.aptoInstalacionesMarsa === valor}
                    onChange={(e) => {
                      const { checked } = e.target;
                      setForm(prev => ({ ...prev, aptoInstalacionesMarsa: checked ? valor : "" }));
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Recomendaciones y Observaciones en dos columnas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Columna 1: Recomendaciones */}
            <div className="bg-white border border-gray-200 rounded-lg p-3">
              <h4 className="font-semibold text-gray-800 mb-3">Recomendaciones</h4>
              <div className="space-y-2">
                <InputCheckbox
                  label="Corregir Agudeza Visual"
                  checked={form?.corregirAgudeza}
                  name="corregirAgudeza"
                  onChange={handleCheckBoxChangeWithObservations}
                />
                <InputCheckbox
                  label="Obesidad I. Dieta Hipocalórica y Ejercicios"
                  checked={form?.obesidadDieta}
                  name="obesidadDieta"
                  onChange={handleCheckBoxChangeWithObservations}
                />
                <InputCheckbox
                  label="D m II controlado, tto con:....."
                  checked={form?.diabetesControlado}
                  name="diabetesControlado"
                  onChange={handleCheckBoxChangeWithObservations}
                />
                <InputCheckbox
                  label="Sobrepeso. Dieta Hipocalórica y Ejercicios"
                  checked={form?.sobrepeso}
                  name="sobrepeso"
                  onChange={handleCheckBoxChangeWithObservations}
                />
                <InputCheckbox
                  label="HTA Controlada, en tto con:..."
                  checked={form?.htaControlada}
                  name="htaControlada"
                  onChange={handleCheckBoxChangeWithObservations}
                />
                <InputCheckbox
                  label="Uso de Lentes Correct. Lectura de Cerca"
                  checked={form?.lentesCorrectivos}
                  name="lentesCorrectivos"
                  onChange={handleCheckBoxChangeWithObservations}
                />
              </div>
            </div>

            {/* Columna 2: Observaciones */}
            <div className="bg-white border border-gray-200 rounded-lg p-3">
              <h4 className="font-semibold text-gray-800 mb-3">Observaciones</h4>
              <InputTextAreaUpper
                name="observaciones"
                value={form.observaciones}
                rows={7}
                onChange={(upper) => {
                  const cie10Lines = upper
                    .split("\n")
                    .filter(l => /^CIE 10:/i.test(l.trim()));
                  const nuevoCie10 = cie10Lines.join("\n");
                  setForm((d) => ({
                    ...d,
                    observaciones: upper,
                    ...(nuevoCie10 !== d.conclusionesCie10 && { conclusionesCie10: nuevoCie10 }),
                  }));
                }}
              />
              <div className="bg-green-200 p-3 rounded-xl col-span-3">
                <CIE10List
                  value={form.conclusionesCie10}
                  fieldName="conclusionesCie10"
                  label="Conclusiones CIE10"
                  token={token}
                  setForm={setForm}
                  setAdditionalForm={setForm}
                  additionalFieldName="observaciones"
                  additionalDelimiter={"\n"}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Columna de Agudeza Visual (derecha) - 1/4 del ancho */}
        <div className="lg:col-span-1 flex flex-col">
          {/* Fila 3: Carga Masiva (no va incrustado) */}
          {!embebido && (
            <button
              type="button"
              onClick={() => setModalCargaMasiva(true)}
              className=" px-4 mx-auto mb-3 verde-btn py-2 rounded flex items-center justify-center gap-2"
            >
              <FontAwesomeIcon icon={faUpload} /> Carga Masiva
            </button>
          )}
          <div className="bg-white border border-gray-200 rounded-lg p-3 flex-1 flex flex-col">
            <h4 className="font-semibold text-gray-800 mb-3">Agudeza Visual</h4>

            {/* Sin Corregir */}
            <div className="mb-4">
              <h5 className="font-semibold text-gray-700 mb-2">Sin Corregir</h5>
              <div className="grid grid-cols-2 gap-3">
                <div className="text-center">
                  <div className="font-semibold mb-2">O.D</div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] min-w-[30px]">V.C.:</span>
                      <InputTextOneLine name="vcOD" value={form?.vcOD} disabled />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] min-w-[30px]">V.L.:</span>
                      <InputTextOneLine name="vlOD" value={form?.vlOD} disabled />
                    </div>
                  </div>
                </div>
                <div className="text-center">
                  <div className="font-semibold mb-2">O.I</div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] min-w-[30px]">V.C.:</span>
                      <InputTextOneLine name="vcOI" value={form?.vcOI} disabled />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] min-w-[30px]">V.L.:</span>
                      <InputTextOneLine name="vlOI" value={form?.vlOI} disabled />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Corregida */}
            {/* Corregida */}
            <div className="mb-4">
              <h5 className="font-semibold text-gray-700 mb-2">Corregida</h5>

              {/* Fila OD y OI */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] min-w-[35px]">V.C.</span>
                    <InputTextOneLine
                      name="vcCorregidaOD"
                      value={form?.vcCorregidaOD}
                      disabled
                      className="flex-1 w-full"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] min-w-[35px]">V.L.</span>
                    <InputTextOneLine
                      name="vlCorregidaOD"
                      value={form?.vlCorregidaOD}
                      disabled
                      className="flex-1 w-full"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] min-w-[35px]">V.C.</span>
                    <InputTextOneLine
                      name="vcCorregidaOI"
                      value={form?.vcCorregidaOI}
                      disabled
                      className="flex-1 w-full"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] min-w-[35px]">V.L.</span>
                    <InputTextOneLine
                      name="vlCorregidaOI"
                      value={form?.vlCorregidaOI}
                      disabled
                      className="flex-1 w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Fila extra (ancho completo) */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] min-w-[45px]">V.Clrs</span>
                  <InputTextOneLine
                    name="vclrs"
                    value={form?.vclrs}
                    disabled
                    className="flex-1 w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] min-w-[45px]">V.B.</span>
                  <InputTextOneLine
                    name="vb"
                    value={form?.vb}
                    disabled
                    className="flex-1 w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] min-w-[45px]">R.P.</span>
                  <InputTextOneLine
                    name="rp"
                    value={form?.rp}
                    disabled
                    className="flex-1 w-full"
                  />
                </div>
              </div>
            </div>


            {/* Enfermedades Oculares */}
            <div className="mb-4 flex-1">
              <h5 className="font-semibold text-gray-700 mb-2">Enfermedades Oculares</h5>
              <InputTextArea rows={5} name="enfermedadesOculares" value={form?.enfermedadesOculares} onChange={handleChange} disabled />
            </div>

            {/* Botones de Acción dentro de la columna derecha */}
            <div className="mt-auto space-y-2">
              {/* Fila 1: Botón 1 y Botón 2 lado a lado */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded flex items-center justify-center gap-2"
                >
                  <FontAwesomeIcon icon={faSave} /> Guardar/Actualizar
                </button>
                {!embebido && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="flex-1 bg-yellow-400 hover:bg-yellow-500 text-white  px-3 py-2 rounded flex items-center justify-center gap-2"
                  >
                    <FontAwesomeIcon icon={faBroom} /> Limpiar
                  </button>
                )}
              </div>

              {/* Fila 2: Input y Botón lado a lado (no va incrustado: Auditoría ya tiene "Ver reporte") */}
              {!embebido && (
                <div className="flex gap-2">
                  <input
                    name="norden"
                    value={form?.norden}
                    onChange={handleChange}
                    className="flex-1 border rounded px-2 py-1"
                    placeholder="N° Orden"
                  />
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="bg-blue-600 hover:bg-blue-700 text-white  px-3 py-2 rounded flex items-center justify-center gap-2"
                  >
                    <FontAwesomeIcon icon={faPrint} /> Imprimir
                  </button>
                </div>
              )}


            </div>
          </div>
        </div>
      </div>
      {modalCargaMasiva && (
        <CargaMasivaAnexo16A
          onClose={() => setModalCargaMasiva(false)}
          token={token}
          userlogued={userlogued}
          userName={userName}
          userDireccion={userDireccion}
          tabla={tabla}
          sede={selectedSede}
        />
      )}
    </div>
  );
}


