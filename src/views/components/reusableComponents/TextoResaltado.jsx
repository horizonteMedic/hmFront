/**
 * Muestra `texto` con la parte que coincide con `buscado` en negrita (sin distinguir mayúsculas).
 * Si no hay coincidencia, muestra el texto tal cual.
 */
export default function TextoResaltado({ texto, buscado, className = "font-bold text-gray-900" }) {
  const t = String(texto ?? "");
  const b = String(buscado ?? "").trim();
  const i = b ? t.toLowerCase().indexOf(b.toLowerCase()) : -1;
  if (i < 0) return t;
  return (
    <>
      {t.slice(0, i)}
      <strong className={className}>{t.slice(i, i + b.length)}</strong>
      {t.slice(i + b.length)}
    </>
  );
}
