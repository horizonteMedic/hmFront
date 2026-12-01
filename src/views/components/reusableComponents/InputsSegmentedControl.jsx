// Selector de una sola opción con forma de control segmentado. Por debajo son radios nativos,
// así que conserva la navegación con teclado.
export default function InputsSegmentedControl({
  name,
  label = "",
  value,
  onChange, // recibe el `value` de la opción elegida
  options = [], // [{ label: "Texto", value: "valor" }]
  disabled = false,
  labelWidth = "80px",
  className = "",
}) {
  const labelId = `${name}-label`;

  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      {/* No es <legend>: Bootstrap la agranda y no coincidiría con las demás etiquetas */}
      {label && (
        <div id={labelId} className="font-semibold" style={{ minWidth: labelWidth }}>
          {label} :
        </div>
      )}
      {/* `border-[1px]` y no `border`: esa clase de Bootstrap pisa el color del borde */}
      <div
        role="radiogroup"
        aria-labelledby={label ? labelId : undefined}
        className={`inline-flex flex-wrap gap-1 p-0.5 rounded-xl border-[1px] border-gray-400 bg-white ${disabled ? "opacity-50" : ""}`}
      >
        {options.map((option) => (
          <label key={option.value} className={disabled ? "cursor-not-allowed" : "cursor-pointer"}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              disabled={disabled}
              className="sr-only peer"
            />
            <span className="block px-4 py-1 rounded-lg text-gray-600 select-none transition-colors peer-checked:bg-primario peer-checked:text-white peer-checked:font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-primario peer-focus-visible:ring-offset-1">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
