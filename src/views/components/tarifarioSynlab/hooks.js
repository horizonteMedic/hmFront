import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "../../../store/auth";
import { agregarFavorito, obtenerFavoritos, quitarFavorito } from "./apiTarifario";
import { mensajeDeError } from "../../admin/panel-de-control/ModuloSalud/utils/apiSalud";

// El valor, cuando deja de cambiar durante `espera` ms (para no consultar en cada tecla).
export function useValorDiferido(valor, espera = 350) {
    const [diferido, setDiferido] = useState(valor);
    useEffect(() => {
        const temporizador = setTimeout(() => setDiferido(valor), espera);
        return () => clearTimeout(temporizador);
    }, [valor, espera]);
    return diferido;
}

// Ejecuta `consultar` (memorizada; null = no consultar) e ignora las respuestas que llegan tarde.
export function useConsulta(consultar) {
    const [estado, setEstado] = useState({ datos: null, cargando: false, error: "" });

    useEffect(() => {
        if (!consultar) {
            setEstado({ datos: null, cargando: false, error: "" });
            return;
        }
        let vigente = true;
        setEstado((previo) => ({ ...previo, cargando: true, error: "" }));
        consultar()
            .then((datos) => vigente && setEstado({ datos, cargando: false, error: "" }))
            .catch((error) => vigente && setEstado({ datos: null, cargando: false, error: mensajeDeError(error, "No se pudo consultar el tarifario.") }));
        return () => {
            vigente = false;
        };
    }, [consultar]);

    return estado;
}

// Favoritos del usuario, guardados en el backend. La estrella cambia al instante y se revierte si falla.
export function useFavoritos() {
    const token = useAuthStore((state) => state.token);
    const [favoritos, setFavoritos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const enCurso = useRef(new Set()); // códigos con un PUT/DELETE sin responder

    useEffect(() => {
        let vigente = true;
        obtenerFavoritos(token)
            .then((lista) => vigente && setFavoritos(lista))
            .catch((e) => vigente && setError(mensajeDeError(e, "No se pudieron obtener los favoritos.")))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, [token]);

    const esFavorito = (codigo) => favoritos.some((f) => f.codigo === codigo);

    const alternar = async (fila) => {
        const { codigo } = fila;
        if (cargando || enCurso.current.has(codigo)) return;
        enCurso.current.add(codigo);

        const estaba = esFavorito(codigo);
        const agregar = (lista) => [...lista.filter((f) => f.codigo !== codigo), fila];
        const quitar = (lista) => lista.filter((f) => f.codigo !== codigo);
        setFavoritos(estaba ? quitar : agregar);
        setError("");
        try {
            await (estaba ? quitarFavorito : agregarFavorito)(codigo, token);
        } catch (e) {
            setFavoritos(estaba ? agregar : quitar);
            setError(mensajeDeError(e, "No se pudo actualizar el favorito."));
        } finally {
            enCurso.current.delete(codigo);
        }
    };

    return { favoritos, esFavorito, alternar, cargando, error };
}
