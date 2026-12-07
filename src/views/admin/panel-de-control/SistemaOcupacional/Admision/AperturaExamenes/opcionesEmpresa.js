// Utilidades para las listas de Empresa / Contrata de Apertura de Exámenes (opciones { id, mensaje, ruc... }).

const normalizar = (texto) => String(texto ?? '').trim().toUpperCase();

// RUC de una opción de empresa / contrata (según la lista viene con un nombre u otro)
export const rucDe = (opcion) => opcion?.rucEmpresa || opcion?.rucContrata || opcion?.ruc || '';

// Une listas sin repetir razones sociales (gana la primera aparición)
export const unirSinDuplicados = (...listas) => {
  const vistos = new Set();
  return listas
    .flatMap((l) => (Array.isArray(l) ? l : []))
    .filter((o) => {
      const clave = normalizar(o?.mensaje);
      if (!clave || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });
};

// Completa el RUC de cada contrata con la lista que sí lo trae (la lista base solo trae la razón social)
export const contratasConRuc = (contratas, contratasConRUC) => {
  const rucPorNombre = new Map(
    (Array.isArray(contratasConRUC) ? contratasConRUC : []).map((c) => [normalizar(c.mensaje), rucDe(c)])
  );
  return (Array.isArray(contratas) ? contratas : []).map((c) =>
    rucDe(c) ? c : { ...c, rucEmpresa: rucPorNombre.get(normalizar(c.mensaje)) || '' }
  );
};
