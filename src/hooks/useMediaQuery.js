import { useState, useEffect } from 'react';

// Devuelve true mientras la pantalla cumpla la media query y se actualiza solo
// cuando cambia (al girar el celular, redimensionar la ventana, etc.).
const useMediaQuery = (query) => {
  const [coincide, setCoincide] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const alCambiar = (e) => setCoincide(e.matches);
    setCoincide(mql.matches);
    mql.addEventListener('change', alCambiar);
    return () => mql.removeEventListener('change', alCambiar);
  }, [query]);

  return coincide;
};

export default useMediaQuery;
