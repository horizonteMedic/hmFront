import { comprimirPdfAzureSiSuperaLimite } from '../../../../utils/helpers';

// Los PDF que superen este peso pasan por el compresor antes de enviarse. El servicio solo recibe PDF.
export const MB_PARA_COMPRIMIR = 10;

export const requiereCompresion = (archivo) =>
  /\.pdf$/i.test(archivo.name) && archivo.size > MB_PARA_COMPRIMIR * 1024 * 1024;

// Conserva el nombre (de él salen la orden y la nomenclatura). Si no se logra comprimir, va el original.
const comprimirUno = async (archivo) => {
  const original = new Uint8Array(await archivo.arrayBuffer());
  const comprimido = await comprimirPdfAzureSiSuperaLimite(original, archivo.name);
  const sirve = comprimido.length < original.length && String.fromCharCode(...comprimido.slice(0, 4)) === '%PDF';
  return sirve ? new File([comprimido], archivo.name, { type: 'application/pdf' }) : archivo;
};

// Devuelve la misma lista con los PDF pesados ya comprimidos, uno a la vez.
export const comprimirPesados = async (archivos, signal, alAvanzar) => {
  const total = archivos.filter(requiereCompresion).length;
  const listos = [];
  let hechos = 0;
  for (const archivo of archivos) {
    if (signal.aborted) break;
    if (requiereCompresion(archivo)) {
      alAvanzar({ hechos, total });
      listos.push(await comprimirUno(archivo));
      hechos += 1;
    } else {
      listos.push(archivo);
    }
  }
  return listos;
};
