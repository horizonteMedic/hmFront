import { useLayoutEffect, useRef } from "react";

/**
 * Campo de una sola "línea lógica" (sin saltos de línea) que crece en alto para mostrar siempre
 * el texto completo. Se usa como un <input type="text">: mismo `name`, `value` y `onChange(evento)`.
 */
export default function TextoAjustable({ value, onChange, className = "", ...props }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ajustar = () => {
      if (!el.offsetWidth) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`; // + borde
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    return () => observador.disconnect();
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => {
        // Al pegar texto con saltos de línea, se vuelven espacios
        if (/\r?\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\r?\n/g, " ");
        onChange?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
      }}
      className={`block w-full resize-none overflow-hidden break-words leading-snug ${className}`}
      {...props}
    />
  );
}
