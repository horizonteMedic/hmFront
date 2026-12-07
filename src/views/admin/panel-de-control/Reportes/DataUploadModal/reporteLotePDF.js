import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { detalleLote } from './cargaMasivaService';
import { ACCIONES, formatearFechaHora, MAX_MB_ARCHIVO, unirErrores } from './cargaMasivaUtils';

const cargarLogo = () =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null); // El reporte sale igual, sin logo
    img.src = '/img/logo-color.png';
  });

const tabla = (doc, y, titulo, columnas, filas, color) => {
  if (!filas.length) return y;
  const inicio = y > 260 ? (doc.addPage(), 20) : y;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(titulo, 10, inicio);
  autoTable(doc, {
    startY: inicio + 4,
    margin: { left: 10, right: 10 },
    head: [columnas],
    body: filas,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: color, textColor: 255 },
  });
  return doc.lastAutoTable.finalY + 10;
};

// PDF de un lote. Recibe el resumen que la pantalla ya consultó; `rechazos` y `omitidos` agregan
// lo que el lote no registra (rechazos inmediatos y archivos que nunca se llegaron a enviar).
export const descargarReporteLote = async (lote, token, { rechazos = [], omitidos = [] } = {}) => {
  const { loteId } = lote;
  const [correctos, fallidos, logo] = await Promise.all([
    detalleLote(loteId, 'OK', token),
    detalleLote(loteId, 'ERROR', token),
    cargarLogo(),
  ]);

  const doc = new jsPDF();
  // Con compresión: sin ella el logo hace que el PDF pese unos 10 MB
  if (logo) doc.addImage(logo, 'PNG', 10, 10, 50, 15, undefined, 'FAST');

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Reporte de Datos Cargados', 10, 32);

  const campos = [
    ['Lote', lote.loteId], ['Fecha', formatearFechaHora(lote.fechaInicio)],
    ['Usuario', lote.usuario], ['Sede', lote.codigoSede],
    ['Total de archivos', lote.totalArchivos], ['Duración', lote.duracionLegible || '—'],
    ['Correctos', `${lote.exitosos} (${lote.creados} nuevos, ${lote.actualizados} actualizados)`], ['Fallidos', lote.fallidos],
  ];
  doc.setFontSize(10);
  campos.forEach(([etiqueta, valor], i) => {
    const x = i % 2 ? 110 : 10;
    const y = 42 + Math.floor(i / 2) * 7;
    doc.setFont('helvetica', 'bold');
    doc.text(`${etiqueta}:`, x, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(valor ?? '—'), x + 35, y);
  });

  const errores = [
    ...unirErrores(fallidos, rechazos).map((e) => [e.nombreArchivo, e.mensajeError || e.descripcionError || e.codigoError]),
    ...omitidos.map((o) => [o.nombre, o.motivo]),
  ];

  let y = 74;
  y = tabla(doc, y, 'Archivos con error:', ['#', 'Nombre del archivo', 'Motivo'],
    errores.map((fila, i) => [i + 1, ...fila]), [255, 99, 132]);
  y = tabla(doc, y, 'Archivos subidos correctamente:', ['#', 'Nombre del archivo', 'Resultado'],
    correctos.map((d, i) => [i + 1, d.nombreArchivo, ACCIONES[d.accion] ?? 'Subido']), [75, 192, 192]);

  if (errores.length) {
    if (y > 275) { doc.addPage(); y = 20; }
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`* Verificar la nomenclatura y que cada archivo no exceda los ${MAX_MB_ARCHIVO} MB. Ante cualquier observación, contactar a Sistemas.`, 10, y);
    doc.setTextColor(0);
  }

  const paginas = doc.internal.getNumberOfPages();
  for (let i = 1; i <= paginas; i += 1) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.text(`Página ${i} de ${paginas}`, 105, 290, { align: 'center' });
  }

  doc.save(`Reporte_carga_${loteId}.pdf`);
};
