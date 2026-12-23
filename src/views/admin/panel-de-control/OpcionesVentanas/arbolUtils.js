export const normalizar = (texto) =>
    (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const porNombre = (a, b) => (a.nombre ?? "").localeCompare(b.nombre ?? "");

export const construirArbol = (ventanas) => {
    const nodos = new Map(ventanas.map((item) => [item.id, { item, hijos: [] }]));
    const raices = [];
    nodos.forEach((nodo) => {
        // Si el padre ya no existe, la ventana se muestra en la raíz para que no quede inaccesible.
        const padre = nodos.get(nodo.item.idPadre);
        (padre ? padre.hijos : raices).push(nodo);
    });
    nodos.forEach((nodo) => nodo.hijos.sort((a, b) => porNombre(a.item, b.item)));
    return raices.sort((a, b) => porNombre(a.item, b.item));
};

export const obtenerAncestros = (ventana, ventanas) => {
    const porId = new Map(ventanas.map((v) => [v.id, v]));
    const ancestros = [];
    const vistos = new Set([ventana?.id]);
    let actual = porId.get(ventana?.idPadre);
    while (actual && !vistos.has(actual.id)) {
        vistos.add(actual.id);
        ancestros.unshift(actual);
        actual = porId.get(actual.idPadre);
    }
    return ancestros;
};

export const obtenerDescendientes = (id, ventanas) => {
    const encontrados = [];
    const vistos = new Set([id]);
    const pendientes = [id];
    while (pendientes.length) {
        const idActual = pendientes.shift();
        ventanas.forEach((v) => {
            if (v.idPadre === idActual && !vistos.has(v.id)) {
                vistos.add(v.id);
                encontrados.push(v);
                pendientes.push(v.id);
            }
        });
    }
    return encontrados;
};

export const rutaCompleta = (ventana, ventanas) =>
    [...obtenerAncestros(ventana, ventanas), ventana].map((v) => v.nombre).join(" › ");

/** Devuelve el mensaje de error del nombre, o "" si es válido. */
export const validarNombreVentana = (nombre, idPadre, ventanas, idPropio = null) => {
    const limpio = nombre.trim();
    if (limpio.length < 3) return "Escribe un nombre de al menos 3 caracteres.";
    if (limpio.length > 100) return "El nombre no puede pasar de 100 caracteres.";
    const repetido = ventanas.some(
        (v) =>
            v.id !== idPropio &&
            (v.idPadre ?? null) === (idPadre ?? null) &&
            normalizar(v.nombre) === normalizar(limpio)
    );
    return repetido ? "Ya existe una ventana con ese nombre en la misma ubicación." : "";
};
