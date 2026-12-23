import { URLAzure } from "../../../config/config";

const BASE = "/api/v01/ct";

const mensajePorEstado = {
    401: "Tu sesión expiró. Vuelve a iniciar sesión.",
    403: "Tu usuario no tiene permiso para hacer este cambio.",
    404: "El servidor no encontró el registro.",
};

// Los DELETE de este backend responden texto plano y los demás JSON: se aceptan ambos.
const pedir = async (ruta, token, { method = "GET", body } = {}) => {
    let respuesta;
    try {
        respuesta = await fetch(`${URLAzure}${BASE}${ruta}`, {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(body ? { "Content-Type": "application/json" } : {}),
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
    } catch {
        throw new Error("No hay conexión con el servidor. Revisa tu internet e inténtalo otra vez.");
    }

    const texto = await respuesta.text();
    let datos = texto;
    try {
        datos = texto ? JSON.parse(texto) : null;
    } catch {
        // Respuesta en texto plano
    }

    if (!respuesta.ok) {
        const detalle = typeof datos === "object" ? datos?.mensaje || datos?.message : "";
        throw new Error(
            mensajePorEstado[respuesta.status] || detalle || `El servidor respondió con error ${respuesta.status}.`
        );
    }
    return datos;
};

const pedirLista = async (ruta, token) => {
    const datos = await pedir(ruta, token);
    return Array.isArray(datos) ? datos : [];
};

// Ventanas (opcionesInterfaz)
export const listarVentanas = (token) => pedirLista("/opcionesInterfaz", token);
export const crearVentana = (datos, token) => pedir("/opcionesInterfaz", token, { method: "POST", body: datos });
export const actualizarVentana = (id, datos, token) =>
    pedir(`/opcionesInterfaz/${id}`, token, { method: "PUT", body: { ...datos, id } });
export const eliminarVentana = (id, token) => pedir(`/opcionesInterfaz/${id}`, token, { method: "DELETE" });

// Catálogo global de acciones (permisosSistema)
export const listarCatalogo = (token) => pedirLista("/permisosSistema/listadoTodosLosPermisos", token);
export const crearAccionCatalogo = (namePermiso, descripcion, token) =>
    pedir("/permisosSistema", token, { method: "POST", body: { namePermiso, descripcion } });
export const actualizarAccionCatalogo = (namePermiso, descripcion, token) =>
    pedir(`/permisosSistema/${encodeURIComponent(namePermiso)}`, token, {
        method: "PUT",
        body: { namePermiso, descripcion },
    });
export const eliminarAccionCatalogo = (namePermiso, token) =>
    pedir(`/permisosSistema/${encodeURIComponent(namePermiso)}`, token, { method: "DELETE" });

// Acciones válidas en cada ventana (posiblesPermisosSistema)
export const listarAccionesDeVentanas = (token) =>
    pedirLista("/posiblesPermisosSistema/listadoPosiblesPermisosAisgnadosEnTotal", token);
export const vincularAccion = (idOpcionInterfaz, namePermiso, token) =>
    pedir("/posiblesPermisosSistema", token, { method: "POST", body: { idOpcionInterfaz, namePermiso } });
export const desvincularAccion = (id, token) => pedir(`/posiblesPermisosSistema/${id}`, token, { method: "DELETE" });

// Roles y sus acciones (permisosAsignadosPorRol)
export const listarRoles = (token) => pedirLista("/rol", token);
export const listarAccesosDeRol = (idRol, token) =>
    pedirLista(`/permisosAsignadosPorRol/listadoVistasYOpcionesAsigPorRol/${idRol}`, token);
export const darAccionARol = (idOpcionInterfaz, namePermiso, idRol, token) =>
    pedir("/permisosAsignadosPorRol", token, { method: "POST", body: { idOpcionInterfaz, namePermiso, idRol } });
// El manual lo describe como POST, pero el backend lo expone como DELETE con query params.
export const quitarAccionARol = (idOpcionInterfaz, namePermiso, idRol, token) =>
    pedir(
        `/permisosAsignadosPorRol/eliminarPermisoAsignadoPorVistaYRol?${new URLSearchParams({
            idRol,
            idOpcionInterfaz,
            namePermiso,
        })}`,
        token,
        { method: "DELETE" }
    );
