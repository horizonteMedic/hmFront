// Fecha y hora locales en formato ISO (toISOString daría la fecha en UTC, un día adelantada por la noche)
export const ahoraISO = () => {
    const ahora = new Date();
    return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
};

export const hoyISO = () => ahoraISO().slice(0, 10);

// "2026-12-07T14:05:00" -> "07-12-2026 14:05"
export const formatoFechaHora = (iso) => {
    if (!iso) return "—";
    const [fecha, hora = ""] = iso.split("T");
    return `${fecha.split("-").reverse().join("-")} ${hora.slice(0, 5)}`.trim();
};
