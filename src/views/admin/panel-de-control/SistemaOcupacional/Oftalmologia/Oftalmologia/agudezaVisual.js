// "00" = sin dato
export const SIN_DATO = "00";

const AMETROPIA_LEVE = { tipo: "AMETROPIA", nivel: "LEVE" };
const AMETROPIA_MODERADA = { tipo: "AMETROPIA", nivel: "MODERADA" };
const AMETROPIA_SEVERA = { tipo: "AMETROPIA", nivel: "SEVERA" };

const GRADOS = {
  "20/20": { tipo: "", nivel: "NINGUNA" },
  "20/25": AMETROPIA_LEVE,
  "20/30": AMETROPIA_LEVE,
  "20/40": AMETROPIA_LEVE,
  "20/50": AMETROPIA_MODERADA,
  "20/60": AMETROPIA_MODERADA,
  "20/70": AMETROPIA_MODERADA,
  "20/100": AMETROPIA_SEVERA,
  "20/150": AMETROPIA_SEVERA,
  "20/200": AMETROPIA_SEVERA,
  "20/400": AMETROPIA_SEVERA,
};

// Con grado conocido pero sin botón: pueden venir de registros anteriores o escribirse a mano
const SIN_BOTON = ["20/60", "20/70"];

// Sin grado de ametropía: no permiten deducir el diagnóstico de lejos ni el de cerca
export const VALORES_SIN_GRADO = ["OJO CIEGO", "PERCIBE LUZ"];

export const VALORES_AGUDEZA = [
  SIN_DATO,
  ...Object.keys(GRADOS).filter((valor) => !SIN_BOTON.includes(valor)),
  ...VALORES_SIN_GRADO,
];

export const nivelAgudeza = (valor) => GRADOS[valor]?.nivel ?? "";

const ojos = (prefijo) => [
  { name: `${prefijo}_od`, ojo: "O.D." },
  { name: `${prefijo}_oi`, ojo: "O.I." },
];

// El orden de los campos define también el avance con Enter entre los llenados manuales.
export const GRUPOS_AGUDEZA = [
  {
    titulo: "Sin Correctores",
    encabezado: "bg-blue-700",
    borde: "border-blue-700",
    bloques: [
      { titulo: "Visión de Cerca", filas: ojos("vc_sinc") },
      { titulo: "Visión de Lejos", filas: ojos("vl_sinc") },
      { titulo: "Binocular (Reev.)", filas: [{ name: "bino_sinc", ojo: "A.O." }] },
    ],
  },
  {
    titulo: "Con Correctores",
    encabezado: "bg-teal-700",
    borde: "border-teal-700",
    bloques: [
      { titulo: "Visión de Cerca", filas: ojos("vc_conc") },
      { titulo: "Visión de Lejos", filas: ojos("vl_conc") },
      { titulo: "Binocular (Reev.)", filas: [{ name: "bino_conc", ojo: "A.O." }] },
    ],
  },
  {
    titulo: "Con Agujero Estenopeico",
    encabezado: "bg-purple-700",
    borde: "border-purple-700",
    bloques: [
      { titulo: "Visión de Cerca", filas: ojos("vc_agujero") },
      { titulo: "Visión de Lejos", filas: ojos("vl_agujero") },
    ],
  },
];

const ORDEN_CAMPOS = GRUPOS_AGUDEZA.flatMap((g) =>
  g.bloques.flatMap((b) => b.filas.map((f) => f.name))
);

export const siguienteCampoAgudeza = (name) =>
  ORDEN_CAMPOS[ORDEN_CAMPOS.indexOf(name) + 1] ?? "reflejos_pupilares";

function diagnosticoLejos(form) {
  const od = GRADOS[form.vl_sinc_od];
  const oi = GRADOS[form.vl_sinc_oi];
  // Sin dato, o valor manual sin grado conocido (p. ej. "CD"): no se puede deducir.
  if (!od || !oi) return "";

  if (od.nivel === "NINGUNA" && oi.nivel === "NINGUNA") return "NINGUNA";
  if (od.tipo && oi.tipo) {
    return od.nivel === oi.nivel
      ? `${od.tipo} ${od.nivel} BILATERAL`
      : `${od.tipo} ${od.nivel} OJO DERECHO Y ${oi.nivel} OJO IZQUIERDO`;
  }
  const texto = (g) => (g.tipo ? `${g.tipo} ${g.nivel}` : g.nivel);
  return `${texto(od)} OJO DERECHO Y ${texto(oi)} OJO IZQUIERDO`;
}

function diagnosticoCerca(form) {
  const { vc_sinc_od: od, vc_sinc_oi: oi } = form;
  if (!od || !oi || od === SIN_DATO || oi === SIN_DATO) return "";
  if (VALORES_SIN_GRADO.includes(od) || VALORES_SIN_GRADO.includes(oi)) return ""; // lo escribe el médico
  if (od === "20/20" && oi === "20/20") return "NINGUNA";

  const edad = parseInt(form.edad);
  if (edad >= 18 && edad <= 39) return "HIPERMETROPIA";
  if (edad >= 40) return "PRESBICIA";
  return "";
}

const CIE10_CERCA = {
  HIPERMETROPIA: "CIE 10: H52.0 - HIPERMETROPÍA",
  PRESBICIA: "CIE 10: H52.4 - PRESBICIA",
};

const cie10Lejos = (diagnostico) =>
  diagnostico.includes("AMETROPIA")
    ? "CIE 10: H54.7 - DISMINUCIÓN DE LA AGUDEZA VISUAL, SIN ESPECIFICACIÓN"
    : "";

const DIAGNOSTICOS = [
  {
    campos: ["vc_sinc_od", "vc_sinc_oi"],
    destino: "presenciaPterigion",
    destinoCie10: "presenciaPterigionCie10",
    generar: diagnosticoCerca,
    cie10: (diagnostico) => CIE10_CERCA[diagnostico] ?? "",
  },
  {
    campos: ["vl_sinc_od", "vl_sinc_oi"],
    destino: "enfOculares",
    destinoCie10: "enfOcularesCie10",
    generar: diagnosticoLejos,
    cie10: cie10Lejos,
  },
];

// Devuelve el formulario con el nuevo valor y, si el campo interviene en un diagnóstico, lo recalcula.
export function aplicarAgudeza(form, name, value) {
  if (form[name] === value) return form;
  const nuevo = { ...form, [name]: value };

  const regla = DIAGNOSTICOS.find((d) => d.campos.includes(name));
  if (!regla) return nuevo;

  const diagnostico = regla.generar(nuevo);
  // Si ya no se puede deducir, solo se borra el texto que generó el sistema, no lo escrito a mano.
  const actual = form[regla.destino];
  if (!diagnostico && (!actual || actual !== regla.generar(form))) return nuevo;

  return {
    ...nuevo,
    [regla.destino]: diagnostico,
    [regla.destinoCie10]: regla.cie10(diagnostico),
  };
}
