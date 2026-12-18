import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTimes, faCloudUploadAlt, faCheckCircle, faTimesCircle, faRotate, faFileExcel } from '@fortawesome/free-solid-svg-icons';
import NewArchivo from '../model/NewArchivo';
import Swal from 'sweetalert2';

const ModalUpload = ({ closeModal, combinedParam, dni, user, token, reloadread, sede }) => {

  const [datosarch, setDatosarch] = useState({
    id: combinedParam.archivoItem.id,
    nombre: combinedParam.archivoItem.nombre,
    extension: combinedParam.archivoItem.extension,
    color: combinedParam.archivoItem.color,
    codigo: combinedParam.archivoItem.codigo,
    nomenclatura: combinedParam.archivoItem.nomenclatura,
    historiaClinica: combinedParam.historiaClinica,
    orden: combinedParam.orden,
    nombres: combinedParam.nombres,
    apellidos: combinedParam.apellidos
  });

  const [filePreview, setFilePreview] = useState(null);
  const [fileUploaded, setFileUploaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState(false);

  const [fileName, setFileName] = useState('')

  // Vista previa local del archivo elegido (antes de subirlo): URL temporal del navegador y cómo mostrarlo.
  const [vistaPrevia, setVistaPrevia] = useState(null);
  useEffect(() => () => { if (vistaPrevia?.url) URL.revokeObjectURL(vistaPrevia.url); }, [vistaPrevia]);

  const formatearTamano = (bytes) =>
    bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  function AleertSucces() {
    Swal.fire({
      title: "¡Exito!",
      text: "Se ha subido con exito el Archivo!",
      icon: "success",
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Aceptar"
    }).then((result) => {
      if (result.isConfirmed) {
        reloadread()
        closeModal()
      }
    });
  }

  const closeCAMUModal = () => {
    closeModal();
  };



  const handleFileInputChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      const fileName = file.name;
      const fileExtension = fileName.split('.').pop().toLowerCase();
      const fileNameWithoutExtension = fileName.substring(0, fileName.lastIndexOf('.'));

      if (datosarch.extension === 'pdf' && fileExtension !== 'pdf') {
        Swal.fire({
          icon: 'error',
          title: 'Error al subir archivo',
          text: 'El archivo debe ser un PDF',
        });
        closeModal()
        return;
      } else if (datosarch.extension !== 'pdf' && !['jpg', 'jpeg', 'png','xlsx'].includes(fileExtension)) {
        Swal.fire({
          icon: 'error',
          title: 'Error al subir archivo',
          text: 'El archivo debe ser una imagen (jpg, jpeg, png)',
        });
        closeModal()
        return;
      }
      let Ripconciv = combinedParam.contrata.split(' ')[0];

      if (sede !== 'HMAC') {
        if (Ripconciv !== 'RIPCONCIV') {
          const Nombres = `${datosarch.apellidos} ${datosarch.nombres}`
          const CodOrden = fileNameWithoutExtension.split('-')

          if (CodOrden.length < 3) {
            Swal.fire({
              icon: 'error',
              title: 'Error al subir archivo',
              text: 'El nombre del archivo no tiene el formato esperado.\n\nRecuerda que debe ser Orden-Nomenclatura-Nombres',
            });
            closeModal();
            return;
          }

          //Nomenclatuura
          const Orden = fileNameWithoutExtension.split('-')[0]
          //Nombre
          const NamePart = CodOrden[2].trim().replace(/\s+/g, ' ')
          const cleanedNamePart = NamePart.replace(/\s+/g, ' ');
          const ApellName = Nombres.trim().replace(/\s+/g, ' ');

          //Cod Orden
          const Nomenclatura = CodOrden[1].trim()

          if (datosarch.orden != Orden) {
            Swal.fire({
              icon: 'error',
              title: 'Error al subir archivo',
              text: `El número de Orden debe ser igual: ${datosarch.orden}. \n\nRecuerda que debe ser Orden-Nomenclatura-Nombres`,
            });
            closeCAMUModal()
            return;
          }

          if (datosarch.nomenclatura.toUpperCase() != Nomenclatura.toUpperCase()) {
            Swal.fire({
              icon: 'error',
              title: 'Error al subir archivo',
              text: `La Nomenlatura debe ser igual: ${datosarch.nomenclatura}. \n\nRecuerda que debe ser Orden-Nomenclatura-Nombres`,
            });
            closeCAMUModal()
            return;
          }


          if (ApellName.toUpperCase() != cleanedNamePart.toUpperCase()) {
            Swal.fire({
              icon: 'error',
              title: 'Error al subir archivo',
              text: `Los Apellidos y Nombres son Incorrectos: ${ApellName}. \n\nRecuerda que debe ser Orden-Nomenclatura-Nombres`,
            });
            closeCAMUModal()
            return;
          }


          const filesave = `${Orden}-${Nomenclatura}-${cleanedNamePart}.${fileExtension}`
          setFileName(filesave);
        } else {
          setFileName(fileName)
        }
      } else {
        setFileName(fileName)
      }


      const reader = new FileReader();
      reader.onload = (e) => {
        const base64String = e.target.result;
        setFilePreview(base64String);
        setFileUploaded(true);
      };
      reader.readAsDataURL(file);

      const tipoVista = fileExtension === 'pdf' ? 'pdf' : ['jpg', 'jpeg', 'png'].includes(fileExtension) ? 'imagen' : 'otro';
      setVistaPrevia({ url: URL.createObjectURL(file), tipo: tipoVista, nombre: file.name, tamano: file.size });
      // Permite volver a elegir el mismo archivo después de cambiarlo.
      event.target.value = '';

    }
  };

  const handleFileInputClick = () => {
    document.getElementById('fileInput').click();
  };

  const handleUpload = () => {

    Swal.fire({
      title: "¿Estas Seguro?",
      text: `Vas a subir este archivo a la Sede ${sede}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Si, Subir!"
    }).then((result) => {
      if (result.isConfirmed) {
        setUploading(true);
        NewArchivo(fileName, dni, datosarch.historiaClinica, datosarch.orden, datosarch.id, user, token, filePreview)
          .then(data => {
            if (data.id) {
              setUploadSuccess(true);
              setUploading(false);
              AleertSucces()
            } else {
              Swal.fire({ title: 'Error', text: 'Ocurrio un error al subir el archivo', icon: 'error' })
            }
          })
          .catch(error => {
            console.error('Error:', error)
          })
      } else {
        closeCAMUModal()
      }
    })


    // Simulando una solicitud de carga (aquí puedes agregar tu lógica real de carga)
  };

  return (
    <div className="fixed top-0 left-0 w-full h-full flex justify-center items-center bg-gray-800 bg-opacity-50 z-50">
      <div className={`bg-white rounded-lg overflow-hidden shadow-xl relative ${vistaPrevia ? "w-[95%] max-w-[900px]" : "w-[95%] max-w-[600px]"}`}>
        <div className="flex justify-between items-center px-4 py-2 bg-gray-200">
          <h2 className=" "> <strong>SUBIR ARCHIVO:</strong> {datosarch.nombre}{datosarch.nomenclatura && <strong> ({datosarch.nomenclatura})</strong>}</h2>
          <button onClick={closeCAMUModal} className="text-black">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        {vistaPrevia ? (
          <div className="mx-auto my-4 w-[94%]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm text-gray-600" title={vistaPrevia.nombre}>
                <strong>{fileName || vistaPrevia.nombre}</strong> · {formatearTamano(vistaPrevia.tamano)}
              </p>
              <button
                type="button"
                onClick={handleFileInputClick}
                disabled={uploading}
                className="shrink-0 rounded border border-gray-300 px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faRotate} /> Cambiar archivo
              </button>
            </div>
            <div className="flex h-[60vh] items-center justify-center overflow-hidden rounded border border-gray-300 bg-gray-100">
              {vistaPrevia.tipo === 'pdf' && (
                <iframe src={vistaPrevia.url} title="Vista previa del PDF" className="h-full w-full" />
              )}
              {vistaPrevia.tipo === 'imagen' && (
                <img src={vistaPrevia.url} alt={vistaPrevia.nombre} className="max-h-full max-w-full object-contain" />
              )}
              {vistaPrevia.tipo === 'otro' && (
                <div className="text-center text-gray-600">
                  <FontAwesomeIcon icon={faFileExcel} className="text-[3em] text-green-600" />
                  <p className="mt-2 font-semibold">Este tipo de archivo no tiene vista previa</p>
                  <p className="text-sm">Revise el nombre y el tamaño antes de subirlo.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto my-8 w-[90%] h-[200px] border-dashed border-4 border-gray-400 flex justify-center items-center cursor-pointer" onClick={handleFileInputClick}>
            <div className="text-center">
              <h2 style={{ fontSize: '24px', fontWeight: 'bold' }}>{datosarch.nombre}.{datosarch.extension}</h2>
              {datosarch.nomenclatura && <p className="font-semibold text-gray-600">Nomenclatura: {datosarch.nomenclatura}</p>}
              <span>Haga clic aquí para seleccionar un archivo</span>
            </div>
          </div>
        )}
        <input
          type="file"
          id="fileInput"
          className="hidden"
          accept={datosarch.extension === 'pdf' ? '.pdf,application/pdf' : '.jpg,.jpeg,.png,.xlsx'}
          onChange={handleFileInputChange}
        />
        {uploading && (
          <div className="flex items-center justify-center py-2">
            <p className="text-blue-500 mr-2">Subiendo archivo...</p>
            <div className="loader ease-linear rounded-full border-8 border-t-8 border-gray-200 h-10 w-10"></div>
          </div>
        )}
        {uploadSuccess && (
          <div className="flex items-center justify-center py-2">
            <FontAwesomeIcon icon={faCheckCircle} className="text-green-500 mr-2" />
            <p className="text-green-500">Archivo subido correctamente</p>
          </div>
        )}
        {uploadError && (
          <div className="flex items-center justify-center py-2">
            <FontAwesomeIcon icon={faTimesCircle} className="text-red-500 mr-2" />
            <p className="text-red-500">El archivo no pudo ser subido</p>
          </div>
        )}
        <button
          onClick={handleUpload}
          disabled={!fileUploaded || uploading}
          style={{ background: datosarch.codigo }}
          className={`block w-full py-2 text-white font-bold uppercase rounded hover:bg-red-600 focus:outline-none focus:bg-red-600 ${(!fileUploaded || uploading) && 'opacity-50 cursor-not-allowed'}`}
        >
          Subir <FontAwesomeIcon icon={faCloudUploadAlt} className="ml-2" />
        </button>
      </div>
    </div>
  );
};

export default ModalUpload;