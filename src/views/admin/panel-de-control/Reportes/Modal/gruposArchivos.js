import { faFile, faFileCsv, faFileImage, faFilePdf } from '@fortawesome/free-solid-svg-icons';

// Utilidades compartidas por el panel "Ver todos" (Modal.jsx) y el selector "Subir archivo"
// (SelectorTipoArchivo.jsx), para que ambos agrupen y pinten los archivos igual.

export const normalizarNomenclatura = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

// Grupos de archivos. Cada archivo (o tipo de archivo) cae en el primer grupo cuya regla coincide con su
// nomenclatura o con el nombre de su tipo; lo que no coincide con ninguno va a "Otros".
export const GRUPOS_ARCHIVOS = [
  { id: 'aptitud', titulo: 'Aptitud y EMO', regla: /^(CAMO|EMPO|EMOA|EMOR|INFORME EMO|ANEXO|TEST ALTURA|TEST CALIENTE)\b/ },
  { id: 'imagenes', titulo: 'Rayos X e imágenes', regla: /^(RX|RAYOS X|INFORME RADIOGRAFICO|OIT|RESMAG)\b|RESONANCIA|RADIOGRAF/ },
  { id: 'laboratorio', titulo: 'Laboratorio', regla: /^(LABORATORIO|MERCURIO|PLOMO|METALES|EXAMEN DE MANGANESO|MANIPULADOR|COVID)\b|LABORATORIO/ },
  { id: 'cardio', titulo: 'Cardiología y espirometría', regla: /^(ELECTROCARDIOGRAMA|ESPIROMETRIA|PRUEBA DE ESFUERZO|RIESGO CARDIOVASCULAR|CCV)\b/ },
  { id: 'psico', titulo: 'Psicología y psicosensométrico', regla: /^(PSICO|INFORME PSICOLOGICO)/ },
  { id: 'especialidades', titulo: 'Oftalmología y otras especialidades', regla: /^(OFTALMOLOGIA|AUDIOMETRIA|ODONTO)/ },
  { id: 'interconsultas', titulo: 'Interconsultas', regla: /^INTERCONSULTA/ },
  { id: 'documentos', titulo: 'Documentos del paciente', regla: /^(DNI|FICHA DE DATOS|DECLARACION|RECETA|LINC|MTR)\b/ },
];
export const GRUPO_OTROS = { id: 'otros', titulo: 'Otros' };

export const grupoDe = (nomenclatura, tipoNombre) => {
  const textos = [normalizarNomenclatura(nomenclatura), normalizarNomenclatura(tipoNombre)].filter(Boolean);
  return GRUPOS_ARCHIVOS.find(g => textos.some(t => g.regla.test(t))) ?? GRUPO_OTROS;
};

// Orden natural: "INTERCONSULTA 2" antes que "INTERCONSULTA 10".
export const compararNatural = (a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

// Reparte los elementos en sus grupos (en el orden de GRUPOS_ARCHIVOS, "Otros" al final) y ordena cada
// grupo con `etiquetaDe`. Los grupos sin elementos no se devuelven.
// `datosDe(item)` debe devolver { nomenclatura, nombre } del elemento para decidir su grupo.
export const agruparPorCategoria = (items, datosDe, etiquetaDe) => {
  const porGrupo = new Map([...GRUPOS_ARCHIVOS, GRUPO_OTROS].map(g => [g.id, { grupo: g, items: [] }]));
  items.forEach(item => {
    const { nomenclatura, nombre } = datosDe(item);
    porGrupo.get(grupoDe(nomenclatura, nombre).id).items.push(item);
  });
  return [...porGrupo.values()]
    .filter(g => g.items.length > 0)
    .map(g => ({ ...g, items: g.items.sort((a, b) => compararNatural(etiquetaDe(a), etiquetaDe(b))) }));
};

// Ícono de archivo según su extensión.
export const iconoDeExtension = (extension) => {
  const ext = String(extension ?? '').toLowerCase();
  if (ext === 'pdf') return faFilePdf;
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return faFileImage;
  if (['xlsx', 'xls', 'csv'].includes(ext)) return faFileCsv;
  return faFile;
};
