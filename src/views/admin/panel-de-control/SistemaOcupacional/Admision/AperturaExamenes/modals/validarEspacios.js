// Etiquetas de los campos de los modales de Empresa y Contrata
const ETIQUETAS = {
  ruc: "RUC",
  razonSocial: "Razón Social",
  direccion: "Dirección",
  distrito: "Distrito",
  provincia: "Provincia",
  departamento: "Departamento",
  telefonos: "Teléfonos",
  responsable: "Responsable",
  email: "Email",
};

// Nombres (para mostrar) de los campos que tienen espacios al inicio o al final
export const camposConEspacios = (formData) =>
  Object.entries(formData ?? {})
    .filter(([, valor]) => typeof valor === "string" && valor !== valor.trim())
    .map(([campo]) => ETIQUETAS[campo] ?? campo);

// Si hay campos con espacios al inicio o al final, muestra el error y devuelve true (no se debe guardar)
export const bloquearSiHayEspacios = (formData, Swal) => {
  const campos = camposConEspacios(formData);
  if (campos.length === 0) return false;
  Swal.fire(
    "Error",
    `No se puede guardar: ${campos.join(", ")} tiene${campos.length > 1 ? "n" : ""} espacios al inicio o al final. Quítelos e intente de nuevo.`,
    "error"
  );
  return true;
};
