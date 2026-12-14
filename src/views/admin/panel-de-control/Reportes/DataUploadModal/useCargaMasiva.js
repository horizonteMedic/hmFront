import { useEffect, useRef, useState } from 'react';
import RefreshToken from '../model/refreshToken';
import { cerrarLote, consultarLote, crearLote, enviarArchivos } from './cargaMasivaService';
import { comprimirPesados, requiereCompresion } from './comprimirPesados';
import { agruparEnEnvios, SERVIDOR } from './cargaMasivaUtils';

const INTERVALO_CONSULTA_MS = 1500;
const MAX_FALLOS_CONSULTA = 5;
const MAX_FALLOS_ENVIO = 6;
const ESPERA_REINTENTO_MS = 3000;
// undefined: fallo de red. Los demás (400, 401, 404, 409...) no se arreglan reintentando.
const ERRORES_REINTENTABLES = [undefined, 413, 502, 503, 504];

const ESTADO_INICIAL = {
  fase: 'inactivo', // inactivo | comprimiendo | enviando | procesando | terminado
  compresion: null, // { hechos, total }
  lote: null,
  total: 0,
  enviados: 0,
  rechazos: [],
  noEnviados: [],
  aviso: '',
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Maneja el flujo completo: comprimir los PDF pesados → crear lote → enviar grupos uno tras otro →
// consultar el avance hasta terminar.
export const useCargaMasiva = (user) => {
  const [carga, setCarga] = useState(ESTADO_INICIAL);
  const abortRef = useRef(null);

  const actualizar = (cambios) => setCarga((prev) => ({ ...prev, ...cambios }));

  // Al cerrar el modal se corta el envío y la consulta; lo ya recibido se sigue procesando en el backend.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Mientras se comprimen o envían archivos, cerrar la pestaña dejaría la carga incompleta.
  useEffect(() => {
    if (!['comprimiendo', 'enviando'].includes(carga.fase)) return undefined;
    const advertir = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', advertir);
    return () => window.removeEventListener('beforeunload', advertir);
  }, [carga.fase]);

  const seguirAvance = async (loteId, token, { signal }) => {
    let fallos = 0;
    while (!signal.aborted) {
      try {
        // La respuesta ya trae los errores: al terminar no hace falta volver a consultar
        const lote = await consultarLote(loteId, token, { signal });
        fallos = 0;
        actualizar({ lote });
        if (lote.terminado) return lote;
      } catch (error) {
        fallos += 1;
        if (error.status === 404 || fallos >= MAX_FALLOS_CONSULTA) throw error;
      }
      await esperar(INTERVALO_CONSULTA_MS);
    }
    return null;
  };

  // Envía los grupos uno tras otro. Si el servidor no soporta uno (502, corte de red...), lo parte en dos y
  // reintenta; un archivo que falla solo queda como no enviado y se continúa con los demás.
  const enviarPorGrupos = async (loteId, archivos, token, signal) => {
    const cola = agruparEnEnvios(archivos);
    const rechazos = [];
    const noEnviados = [];
    let enviados = 0;
    let fallosSeguidos = 0;
    let motivo = '';
    let detenido = false;
    let cerrado = false;

    while (cola.length && !detenido && !signal.aborted) {
      const grupo = cola.shift();
      const esUltimo = cola.length === 0;
      try {
        const res = await enviarArchivos(loteId, grupo, esUltimo, token, signal);
        rechazos.push(...(res.rechazos ?? []));
        enviados += grupo.length;
        fallosSeguidos = 0;
        cerrado = esUltimo;
        actualizar({ enviados, rechazos: [...rechazos] });
      } catch (error) {
        console.warn(`Falló un envío de ${grupo.length} archivo(s)`, error);
        // Sin status no hubo respuesta que el navegador pueda leer (así llega un 502 de Azure)
        motivo = error.status ? error.message : 'el servidor no respondió';
        fallosSeguidos += 1;
        detenido = !ERRORES_REINTENTABLES.includes(error.status) || fallosSeguidos >= MAX_FALLOS_ENVIO;
        if (detenido) {
          cola.unshift(grupo);
        } else {
          if (grupo.length > 1) {
            const mitad = Math.ceil(grupo.length / 2);
            cola.unshift(grupo.slice(0, mitad), grupo.slice(mitad));
          } else {
            noEnviados.push(grupo[0]);
          }
          await esperar(ESPERA_REINTENTO_MS);
        }
      }
    }

    noEnviados.push(...cola.flat());
    let aviso = '';
    if (detenido) aviso = `Se detuvo el envío: ${motivo}`;
    else if (noEnviados.length) aviso = `No se pudieron enviar ${noEnviados.length} archivo(s): ${motivo}`;

    return { rechazos, noEnviados: noEnviados.map((a) => a.name), cerrado, aviso };
  };

  // Devuelve { lote, rechazos, noEnviados } al terminar, o null si se canceló.
  // Lanza un error solo si no se llegó a crear el lote.
  const iniciar = async ({ archivos, codigoSede, nomenclatura }) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const fase = archivos.some(requiereCompresion) ? 'comprimiendo' : 'enviando';
    setCarga({ ...ESTADO_INICIAL, fase, total: archivos.length });

    let token;
    let loteId;
    let listos;
    try {
      // Antes de crear el lote, para que la sesión y el lote no esperen mientras se comprime
      listos = await comprimirPesados(archivos, signal, (compresion) => actualizar({ compresion }));
      if (signal.aborted) return null;
      actualizar({ fase: 'enviando' });
      // El token se refresca antes de empezar para que no venza a mitad del proceso
      token = await RefreshToken();
      if (!token) throw new Error('No se pudo refrescar la sesión. Por favor vuelve a iniciar sesión.');
      const lote = await crearLote({
        codigoSede,
        servidor: SERVIDOR,
        usuario: user,
        nomenclaturaTipoArchivo: nomenclatura,
        totalEsperado: archivos.length,
      }, token, signal);
      loteId = lote.loteId;
      actualizar({ lote });
    } catch (error) {
      if (signal.aborted) return null;
      setCarga(ESTADO_INICIAL);
      throw error;
    }

    const { rechazos, noEnviados, cerrado, aviso } = await enviarPorGrupos(loteId, listos, token, signal);

    // Si no llegó el envío con ultimoEnvio=true, hay que cerrar el lote para que pueda terminar
    if (!cerrado) {
      try {
        await cerrarLote(loteId, token);
      } catch (error) {
        if (error.status !== 409) {
          actualizar({ fase: 'terminado', noEnviados, aviso: `${aviso} No se pudo cerrar el lote ${loteId}; revísalo en el historial.` });
          return { lote: null, rechazos, noEnviados };
        }
      }
    }
    if (signal.aborted) return null;

    actualizar({ fase: 'procesando', noEnviados, aviso });
    try {
      const lote = await seguirAvance(loteId, token, { signal });
      if (!lote) return null;
      actualizar({ fase: 'terminado', lote });
      return { lote, rechazos, noEnviados };
    } catch (error) {
      if (signal.aborted) return null;
      actualizar({
        fase: 'terminado',
        aviso: `${aviso} No se pudo consultar el avance (${error.message}). El proceso continúa: revisa el lote ${loteId} en el historial.`.trim(),
      });
      return { lote: null, rechazos, noEnviados };
    }
  };

  const reiniciar = () => setCarga(ESTADO_INICIAL);

  return { ...carga, iniciar, reiniciar };
};
