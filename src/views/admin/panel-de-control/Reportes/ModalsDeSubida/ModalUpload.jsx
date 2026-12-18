import { useState, useEffect, useRef } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faXmark, faCloudArrowUp, faCopy, faCheck, faCircleCheck, faTriangleExclamation,
  faRotate, faFileExcel, faFilePdf, faFileImage, faSpinner,
} from '@fortawesome/free-solid-svg-icons';
import NewArchivo from '../model/NewArchivo';
import Swal from 'sweetalert2';

const EXT_IMAGEN = ['jpg', 'jpeg', 'png'];
const limpiarEspacios = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ');
const formatearTamano = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const ModalUpload = ({ closeModal, combinedParam, dni, user, token, reloadread, sede }) => {
  const tipo = combinedParam.archivoItem;
  const extensionTipo = String(tipo.extension ?? '').toLowerCase();
  const esPdf = extensionTipo === 'pdf';
  const extensionesPermitidas = esPdf ? ['pdf'] : [...EXT_IMAGEN, 'xlsx'];
  const color = tipo.codigo || '#233245';

  const nombrePaciente = limpiarEspacios(`${combinedParam.apellidos ?? ''} ${combinedParam.nombres ?? ''}`);
  // Fuera de HMAC (y salvo contratas RIPCONCIV) el archivo debe llamarse Orden-Nomenclatura-Apellidos Nombres.
  const esRipconciv = String(combinedParam.contrata ?? '').split(' ')[0] === 'RIPCONCIV';
  const validaNombre = sede !== 'HMAC' && !esRipconciv;
  const nombreBase = `${combinedParam.orden}-${tipo.nomenclatura}-${nombrePaciente}`;
  const nombreSugerido = `${nombreBase}.${extensionTipo || 'pdf'}`;

  const inputRef = useRef(null);
  const [copiado, setCopiado] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [error, setError] = useState(null); // { titulo, detalle }
  const [archivo, setArchivo] = useState(null); // { nombreFinal, base64, url, vista, nombre, tamano }
  const [uploading, setUploading] = useState(false);

  // Libera la URL temporal de la vista previa al cambiar de archivo o cerrar.
  useEffect(() => () => { if (archivo?.url) URL.revokeObjectURL(archivo.url); }, [archivo]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !uploading) closeModal(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [uploading]);

  const copiarNombre = async () => {
    try {
      await navigator.clipboard.writeText(nombreBase);
    } catch {
      // Navegadores sin permiso de portapapeles: se copia con un textarea temporal.
      const t = document.createElement('textarea');
      t.value = nombreBase;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  // Devuelve el nombre con que se guardará el archivo, o un error explicando qué corregir.
  const validarArchivo = (file) => {
    const extension = file.name.split('.').pop().toLowerCase();
    if (!extensionesPermitidas.includes(extension)) {
      return { error: { titulo: `Formato no permitido (.${extension})`, detalle: esPdf ? 'Este tipo de archivo debe ser un PDF.' : 'Debe ser una imagen (jpg, jpeg, png) o un Excel (xlsx).' } };
    }
    if (!validaNombre) return { nombreFinal: file.name, extension };

    // Se valida por prefijos y no partiendo por "-": hay nomenclaturas que llevan guion (p. ej. "ALTURA 1-8").
    const sinExtension = limpiarEspacios(file.name.substring(0, file.name.lastIndexOf('.')));
    const resto0 = sinExtension.toUpperCase();
    const orden = String(combinedParam.orden);
    const nomenclatura = limpiarEspacios(tipo.nomenclatura).toUpperCase();
    const formato = 'Recuerde: Orden-Nomenclatura-Apellidos Nombres';

    if (!resto0.startsWith(`${orden}-`)) {
      return { error: { titulo: 'El número de orden no coincide', detalle: `Debe empezar con "${orden}-" y el archivo empieza con "${sinExtension.split('-')[0]}". ${formato}` } };
    }
    const resto1 = resto0.slice(orden.length + 1).trimStart();
    if (!resto1.startsWith(`${nomenclatura}-`)) {
      return { error: { titulo: 'La nomenclatura no coincide', detalle: `Después de la orden debe ir "${tipo.nomenclatura}-". ${formato}` } };
    }
    const nombre = limpiarEspacios(resto1.slice(nomenclatura.length + 1));
    if (nombrePaciente.toUpperCase() !== nombre) {
      return { error: { titulo: 'Los apellidos y nombres no coinciden', detalle: `Debe ser "${nombrePaciente}" y el archivo tiene "${nombre || '(vacío)'}".` } };
    }
    return { nombreFinal: `${orden}-${limpiarEspacios(tipo.nomenclatura)}-${nombrePaciente}.${extension}`, extension };
  };

  const procesarArchivo = (file) => {
    if (!file) return;
    const resultado = validarArchivo(file);
    if (resultado.error) {
      setError(resultado.error);
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const vista = resultado.extension === 'pdf' ? 'pdf' : EXT_IMAGEN.includes(resultado.extension) ? 'imagen' : 'otro';
      setArchivo({
        nombreFinal: resultado.nombreFinal,
        base64: e.target.result,
        url: URL.createObjectURL(file),
        vista,
        nombre: file.name,
        tamano: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  const onInputChange = (e) => {
    procesarArchivo(e.target.files[0]);
    e.target.value = ''; // permite volver a elegir el mismo archivo
  };

  const onDrop = (e) => {
    e.preventDefault();
    setArrastrando(false);
    if (!uploading) procesarArchivo(e.dataTransfer.files[0]);
  };

  const abrirSelector = () => { if (!uploading) inputRef.current?.click(); };

  const handleUpload = async () => {
    if (!archivo || uploading) return;
    const { isConfirmed } = await Swal.fire({
      title: '¿Subir archivo?',
      html: `Se subirá <strong>${archivo.nombreFinal.replace(/[<>&]/g, '')}</strong> a la sede <strong>${sede}</strong>.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#233245',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Sí, subir',
      cancelButtonText: 'Cancelar',
    });
    if (!isConfirmed) return;

    setUploading(true);
    setError(null);
    try {
      const data = await NewArchivo(archivo.nombreFinal, dni, combinedParam.historiaClinica, combinedParam.orden, tipo.id, user, token, archivo.base64);
      if (!data?.id) throw new Error('El servidor no confirmó la subida.');
      await Swal.fire({ title: '¡Listo!', text: 'El archivo se subió correctamente.', icon: 'success', confirmButtonColor: '#233245', timer: 2500, timerProgressBar: true });
      reloadread();
      closeModal();
    } catch (err) {
      console.error('Error al subir archivo', err);
      setError({ titulo: 'No se pudo subir el archivo', detalle: err?.message || 'Intente nuevamente.' });
      setUploading(false);
    }
  };

  const iconoTipo = esPdf ? faFilePdf : faFileImage;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-800/50 p-3 text-[12px] text-gray-800 2xl:text-[13px]" onClick={() => !uploading && closeModal()}>
      <div
        className={`flex max-h-[95vh] w-full flex-col overflow-hidden rounded-lg bg-white shadow-xl ${archivo ? 'max-w-[900px]' : 'max-w-[720px]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Encabezado: tipo de archivo, orden e historia */}
        <div className="flex items-center gap-3 bg-primario px-4 py-2.5 text-white">
          <FontAwesomeIcon icon={iconoTipo} className="shrink-0 text-[1.4em]" style={{ color: `color-mix(in srgb, ${color} 60%, white)` }} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.1em] font-semibold" title={tipo.nombre}>Subir {tipo.nombre}</h2>
            <p className="text-[0.9em] text-white/60">
              Orden {combinedParam.orden} · HC {combinedParam.historiaClinica}
              {tipo.nomenclatura && tipo.nomenclatura !== tipo.nombre && <> · {tipo.nomenclatura}</>}
            </p>
          </div>
          <button onClick={closeModal} disabled={uploading} title="Cerrar (Esc)" className="rounded px-2 py-1 text-[1.3em] hover:bg-white/10 disabled:opacity-40">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Nombre requerido (en una sola línea). Una vez elegido un archivo válido se oculta para dar espacio a la vista previa. */}
          {!archivo && (
            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="text-[0.85em] font-semibold uppercase tracking-wide text-gray-500">
                  {validaNombre ? 'Nombre que debe tener el archivo' : 'Nombre sugerido (opcional en esta sede)'}
                </span>
                <span className="text-[0.85em] text-gray-400">Se copia sin «.{extensionTipo || 'pdf'}»</span>
              </div>
              <div className="flex overflow-hidden rounded-md border border-gray-300">
                <div className="flex min-w-0 flex-1 items-center whitespace-nowrap bg-gray-50 px-3 py-2" title={nombreSugerido}>
                  <span className="min-w-0 select-all truncate font-semibold text-gray-800">{nombreBase}</span>
                  <span className="shrink-0 text-gray-400">.{extensionTipo || 'pdf'}</span>
                </div>
                <button
                  type="button"
                  onClick={copiarNombre}
                  title="Copiar el nombre para pegarlo al renombrar el archivo"
                  className={`flex w-[92px] shrink-0 items-center justify-center gap-1.5 border-l border-gray-300 font-semibold transition active:scale-95 ${copiado ? 'bg-green-50 text-green-700' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                >
                  <FontAwesomeIcon icon={copiado ? faCheck : faCopy} /> {copiado ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          )}

          {/* Elegir archivo (clic o arrastrar) o vista previa */}
          {!archivo ? (
            <div
              role="button"
              tabIndex={0}
              onClick={abrirSelector}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirSelector(); } }}
              onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={onDrop}
              className={`group flex cursor-pointer items-center justify-center gap-4 rounded-lg border-2 border-dashed px-4 py-6 transition ${
                arrastrando ? 'border-blue-500 bg-blue-50' : error ? 'border-red-300 bg-red-50/40 hover:bg-red-50' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50/40'
              }`}
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[1.6em] transition ${arrastrando ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                <FontAwesomeIcon icon={faCloudArrowUp} />
              </span>
              <div>
                <p className="text-[1.1em] font-semibold text-gray-700">
                  {arrastrando ? 'Suelte el archivo aquí' : <>Arrastre el archivo aquí o <span className="text-blue-600 underline-offset-2 group-hover:underline">elija uno</span></>}
                </p>
                <p className="text-gray-500">Formato permitido: {extensionesPermitidas.map(e => `.${e}`).join(', ')}</p>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2">
                <p className="min-w-0 text-green-800">
                  <FontAwesomeIcon icon={faCircleCheck} className="mr-1.5" />
                  {validaNombre ? 'Nombre correcto. ' : ''}Se guardará como <strong className="break-all">{archivo.nombreFinal}</strong>
                  <span className="text-green-700/70"> · {formatearTamano(archivo.tamano)}</span>
                </p>
                <button
                  type="button"
                  onClick={abrirSelector}
                  disabled={uploading}
                  className="shrink-0 rounded border border-gray-300 bg-white px-2 py-1 font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  <FontAwesomeIcon icon={faRotate} /> Cambiar
                </button>
              </div>
              <div
                className="flex h-[55vh] items-center justify-center overflow-hidden rounded-lg border border-gray-300 bg-gray-100"
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
              >
                {archivo.vista === 'pdf' && <iframe src={archivo.url} title="Vista previa del PDF" className="h-full w-full" />}
                {archivo.vista === 'imagen' && <img src={archivo.url} alt={archivo.nombre} className="max-h-full max-w-full object-contain" />}
                {archivo.vista === 'otro' && (
                  <div className="text-center text-gray-600">
                    <FontAwesomeIcon icon={faFileExcel} className="text-[3em] text-green-600" />
                    <p className="mt-2 font-semibold">Este tipo de archivo no tiene vista previa</p>
                    <p>Revise el nombre y el tamaño antes de subirlo.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error en línea: el modal no se cierra, se corrige y se vuelve a elegir */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800" role="alert">
              <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" />
              <div>
                <p className="font-semibold">{error.titulo}</p>
                {error.detalle && <p className="text-red-700/90">{error.detalle}</p>}
              </div>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={extensionesPermitidas.map(e => `.${e}`).join(',')}
            onChange={onInputChange}
          />
        </div>

        {/* Acciones */}
        <div className="flex items-center justify-end gap-2 border-t bg-gray-50 px-4 py-2.5">
          <button type="button" onClick={closeModal} disabled={uploading} className="rounded px-4 py-1.5 font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!archivo || uploading}
            title={!archivo ? 'Primero elija un archivo' : 'Subir archivo'}
            className="flex items-center gap-2 rounded px-5 py-1.5 font-semibold text-white transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ backgroundColor: color }}
          >
            <FontAwesomeIcon icon={uploading ? faSpinner : faCloudArrowUp} spin={uploading} />
            {uploading ? 'Subiendo…' : 'Subir archivo'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalUpload;
