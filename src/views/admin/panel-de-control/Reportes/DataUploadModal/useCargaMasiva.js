import { useEffect, useRef, useState } from 'react';
import RefreshToken from '../model/refreshToken';
import { cerrarLote, consultarLote, crearLote, enviarArchivos } from './cargaMasivaService';
import { agruparEnEnvios, SERVIDOR } from './cargaMasivaUtils';

const INTERVALO_CONSULTA_MS = 1500;
const MAX_FALLOS_CONSULTA = 5;

const ESTADO_INICIAL = {
  fase: 'inactivo', // inactivo | enviando | procesando | terminado
  lote: null,
  total: 0,
  enviados: 0,
  rechazos: [],
  noEnviados: [],
  aviso: '',
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Maneja el flujo completo: crear lote → enviar grupos uno tras otro → consultar el avance hasta terminar.
export const useCargaMasiva = (user) => {
  const [carga, setCarga] = useState(ESTADO_INICIAL);
  const abortRef = useRef(null);

  const actualizar = (cambios) => setCarga((prev) => ({ ...prev, ...cambios }));

  // Al cerrar el modal se corta el envío y la consulta; lo ya recibido se sigue procesando en el backend.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Mientras se envían archivos, cerrar la pestaña dejaría la carga incompleta.
  useEffect(() => {
    if (carga.fase !== 'enviando') return undefined;
    const advertir = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', advertir);
    return () => window.removeEventListener('beforeunload', advertir);
  }, [carga.fase]);

  const seguirAvance = async (loteId, token, { signal }) => {
    let fallos = 0;
    while (!signal.aborted) {
      try {
        const lote = await consultarLote(loteId, token, { incluirErrores: false, signal });
        fallos = 0;
        actualizar({ lote });
        if (lote.terminado) return consultarLote(loteId, token, { incluirErrores: true, signal });
      } catch (error) {
        fallos += 1;
        if (error.status === 404 || fallos >= MAX_FALLOS_CONSULTA) throw error;
      }
      await esperar(INTERVALO_CONSULTA_MS);
    }
    return null;
  };

  // Devuelve { lote, rechazos, noEnviados } al terminar, o null si se canceló.
  // Lanza un error solo si no se llegó a crear el lote.
  const iniciar = async ({ archivos, codigoSede, nomenclatura }) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setCarga({ ...ESTADO_INICIAL, fase: 'enviando', total: archivos.length });

    let token;
    let loteId;
    try {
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

    const grupos = agruparEnEnvios(archivos);
    const rechazos = [];
    let enviados = 0;
    let aviso = '';

    for (let i = 0; i < grupos.length && !signal.aborted; i += 1) {
      try {
        const res = await enviarArchivos(loteId, grupos[i], i === grupos.length - 1, token, signal);
        rechazos.push(...(res.rechazos ?? []));
        enviados += grupos[i].length;
        actualizar({ enviados, rechazos: [...rechazos] });
      } catch (error) {
        aviso = `Se detuvo el envío: ${error.message}`;
        break;
      }
    }

    const noEnviados = archivos.slice(enviados).map((a) => a.name);

    // Si no llegó el último grupo, hay que cerrar el lote para que pueda terminar
    if (noEnviados.length) {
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
