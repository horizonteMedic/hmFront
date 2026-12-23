import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../../../../store/auth";
import * as api from "./gestionOpcionesApi";
import { normalizar, obtenerDescendientes } from "./arbolUtils";

const CONSULTAS_SIMULTANEAS = 6;

const fechaHoy = () => {
    const f = new Date();
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};

const mensajeDe = (resultado) => resultado.reason?.message ?? "Error desconocido";

export const useGestionOpciones = () => {
    const token = useAuthStore((state) => state.token);
    const usuario = useAuthStore((state) => state.userlogued?.sub ?? "");

    const [ventanas, setVentanas] = useState([]);
    const [vinculos, setVinculos] = useState([]); // qué acciones admite cada ventana
    const [catalogo, setCatalogo] = useState([]);
    const [roles, setRoles] = useState([]);
    const [accesos, setAccesos] = useState({}); // idRol -> vistas con sus acciones, o null si no se pudo leer
    const [cargando, setCargando] = useState(true);
    const [cargandoAccesos, setCargandoAccesos] = useState(false);
    const [error, setError] = useState("");
    const [errorAcciones, setErrorAcciones] = useState("");

    const cargarAccesos = useCallback(async (listaRoles) => {
        setCargandoAccesos(true);
        const resultado = {};
        const pendientes = [...listaRoles];
        const trabajador = async () => {
            while (pendientes.length) {
                const { idRol } = pendientes.shift();
                try {
                    resultado[idRol] = await api.listarAccesosDeRol(idRol, token);
                } catch {
                    resultado[idRol] = null;
                }
            }
        };
        await Promise.all(Array.from({ length: CONSULTAS_SIMULTANEAS }, trabajador));
        setAccesos((previos) => ({ ...previos, ...resultado }));
        setCargandoAccesos(false);
    }, [token]);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        setErrorAcciones("");
        const [resVentanas, resVinculos, resCatalogo, resRoles] = await Promise.allSettled([
            api.listarVentanas(token),
            api.listarAccionesDeVentanas(token),
            api.listarCatalogo(token),
            api.listarRoles(token),
        ]);

        if (resVentanas.status === "fulfilled") setVentanas(resVentanas.value);
        else setError(mensajeDe(resVentanas));

        // Sin las tres listas no se puede saber qué está en uso, así que se bloquea la edición de acciones.
        const fallida = [resVinculos, resCatalogo, resRoles].find((r) => r.status === "rejected");
        if (fallida) {
            setErrorAcciones(mensajeDe(fallida));
        } else {
            setVinculos(resVinculos.value);
            setCatalogo(resCatalogo.value);
            const ordenados = [...resRoles.value].sort((a, b) => (a.nombre ?? "").localeCompare(b.nombre ?? ""));
            setRoles(ordenados);
            cargarAccesos(ordenados);
        }
        setCargando(false);
    }, [token, cargarAccesos]);

    useEffect(() => {
        if (token) cargar();
    }, [token, cargar]);

    const accionesPorVentana = useMemo(() => {
        const mapa = new Map();
        vinculos.forEach((v) => {
            if (!mapa.has(v.idOpcionInterfaz)) mapa.set(v.idOpcionInterfaz, []);
            mapa.get(v.idOpcionInterfaz).push(v);
        });
        mapa.forEach((lista) => lista.sort((a, b) => a.namePermiso.localeCompare(b.namePermiso)));
        return mapa;
    }, [vinculos]);

    // El listado por rol identifica la ventana por nombre, no por id. Solo se compara también
    // el padre cuando hay dos ventanas con el mismo nombre.
    const esLaVentana = useCallback((vista, ventana) => {
        if (vista.nombre !== ventana.nombre) return false;
        const nombreUnico = ventanas.filter((v) => v.nombre === ventana.nombre).length === 1;
        return nombreUnico || (vista.idPadre ?? null) === (ventana.idPadre ?? null);
    }, [ventanas]);

    /** true / false, o null si no se pudieron leer los accesos del rol. */
    const rolTieneAccion = useCallback((idRol, ventana, namePermiso) => {
        const vistas = accesos[idRol];
        if (!vistas) return null;
        return vistas.some((v) => esLaVentana(v, ventana) && (v.listaPermisos ?? []).includes(namePermiso));
    }, [accesos, esLaVentana]);

    const cambiarAccesoLocal = (idRol, ventana, namePermiso, activo) =>
        setAccesos((previos) => {
            const vistas = previos[idRol];
            if (!vistas) return previos;
            const sinAccion = vistas.map((v) =>
                esLaVentana(v, ventana)
                    ? { ...v, listaPermisos: (v.listaPermisos ?? []).filter((p) => p !== namePermiso) }
                    : v
            );
            if (!activo) return { ...previos, [idRol]: sinAccion };
            const indice = sinAccion.findIndex((v) => esLaVentana(v, ventana));
            if (indice === -1) {
                sinAccion.push({ nombre: ventana.nombre, idPadre: ventana.idPadre, listaPermisos: [namePermiso] });
            } else {
                const vista = sinAccion[indice];
                sinAccion[indice] = { ...vista, listaPermisos: [...vista.listaPermisos, namePermiso] };
            }
            return { ...previos, [idRol]: sinAccion };
        });

    const cambiarAcceso = async (idRol, ventana, namePermiso, activo) => {
        if (activo) await api.darAccionARol(ventana.id, namePermiso, idRol, token);
        else await api.quitarAccionARol(ventana.id, namePermiso, idRol, token);
        cambiarAccesoLocal(idRol, ventana, namePermiso, activo);
    };

    /**
     * Registra la acción en el catálogo (si es nueva), la habilita en la ventana y la asigna a los roles.
     * Devuelve los nombres de los roles que no se pudieron asignar.
     */
    const agregarAccion = async (ventana, { nombre, descripcion, idRoles }) => {
        const existente = catalogo.find((a) => normalizar(a.namePermiso) === normalizar(nombre));
        const namePermiso = existente?.namePermiso ?? nombre.trim();
        if (!existente) {
            const nueva = { namePermiso, descripcion: descripcion.trim() };
            await api.crearAccionCatalogo(nueva.namePermiso, nueva.descripcion, token);
            setCatalogo((previo) => [...previo, nueva]);
        }

        const creado = await api.vincularAccion(ventana.id, namePermiso, token);
        if (creado?.id) {
            setVinculos((previos) => [...previos, { id: creado.id, idOpcionInterfaz: ventana.id, namePermiso }]);
        } else {
            setVinculos(await api.listarAccionesDeVentanas(token));
        }

        const fallidos = [];
        for (const idRol of idRoles) {
            try {
                await cambiarAcceso(idRol, ventana, namePermiso, true);
            } catch {
                fallidos.push(roles.find((r) => r.idRol === idRol)?.nombre ?? `Rol ${idRol}`);
            }
        }
        return fallidos;
    };

    /** Quita la acción a los roles que la tienen y luego la retira de la ventana. */
    const quitarAccion = async (ventana, vinculo) => {
        for (const { idRol } of roles) {
            if (rolTieneAccion(idRol, ventana, vinculo.namePermiso)) {
                await cambiarAcceso(idRol, ventana, vinculo.namePermiso, false);
            }
        }
        await api.desvincularAccion(vinculo.id, token);
        setVinculos((previos) => previos.filter((v) => v.id !== vinculo.id));
    };

    const editarDescripcionAccion = async (namePermiso, descripcion) => {
        await api.actualizarAccionCatalogo(namePermiso, descripcion.trim(), token);
        setCatalogo((previo) =>
            previo.map((a) => (a.namePermiso === namePermiso ? { ...a, descripcion: descripcion.trim() } : a))
        );
    };

    const eliminarAccion = async (namePermiso) => {
        await api.eliminarAccionCatalogo(namePermiso, token);
        setCatalogo((previo) => previo.filter((a) => a.namePermiso !== namePermiso));
    };

    const nivelBajo = (idPadre) => {
        const padre = ventanas.find((v) => v.id === idPadre);
        return padre ? (padre.nivel ?? 0) + 1 : 0;
    };

    const agregarVentana = async (datos) => {
        const nueva = {
            nombre: datos.nombre.trim(),
            rutaVista: datos.rutaVista.trim() || null,
            descripcion: datos.descripcion.trim(),
            estado: datos.estado,
            idPadre: datos.idPadre ?? null,
            nivel: nivelBajo(datos.idPadre),
            fechaRegistro: fechaHoy(),
            userRegistro: usuario,
            fechaActualizacion: null,
            userActualizacion: null,
        };
        const creada = await api.crearVentana(nueva, token);
        if (creada?.id) {
            setVentanas((previas) => [...previas, creada]);
            return creada;
        }
        setVentanas(await api.listarVentanas(token));
        return null;
    };

    const guardarVentana = async (original, cambios) => {
        const enviar = async (ventana) => {
            const datos = { ...ventana, fechaActualizacion: fechaHoy(), userActualizacion: usuario };
            await api.actualizarVentana(ventana.id, datos, token);
            setVentanas((previas) => previas.map((v) => (v.id === ventana.id ? datos : v)));
        };

        const idPadre = cambios.idPadre ?? null;
        const cambiaPadre = idPadre !== (original.idPadre ?? null);
        const nivel = cambiaPadre ? nivelBajo(idPadre) : original.nivel;
        await enviar({
            ...original,
            nombre: cambios.nombre.trim(),
            rutaVista: (cambios.rutaVista ?? "").trim() || null,
            descripcion: (cambios.descripcion ?? "").trim(),
            estado: cambios.estado,
            idPadre,
            nivel,
        });

        // El listado por rol identifica la ventana por nombre y padre: se vuelve a leer si cambió alguno.
        const cambiaIdentidad = cambiaPadre || cambios.nombre.trim() !== original.nombre;

        // Al mover una rama, el nivel de todo lo que cuelga de ella también cambia.
        const diferencia = nivel - (original.nivel ?? 0);
        if (cambiaPadre && diferencia !== 0) {
            try {
                for (const hija of obtenerDescendientes(original.id, ventanas)) {
                    await enviar({ ...hija, nivel: (hija.nivel ?? 0) + diferencia });
                }
            } catch (e) {
                throw new Error(`La ventana se movió, pero no se actualizó el nivel de todas sus subventanas. ${e.message}`);
            }
        }
        if (cambiaIdentidad) await cargarAccesos(roles);
    };

    const borrarVentana = async (id) => {
        await api.eliminarVentana(id, token);
        setVentanas((previas) => previas.filter((v) => v.id !== id));
    };

    return {
        ventanas, catalogo, roles, vinculos, accionesPorVentana,
        cargando, cargandoAccesos, error, errorAcciones,
        recargar: cargar,
        recargarAccesos: () => cargarAccesos(roles),
        rolTieneAccion, cambiarAcceso, agregarAccion, quitarAccion,
        editarDescripcionAccion, eliminarAccion,
        agregarVentana, guardarVentana, borrarVentana,
    };
};
