/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // RadioTable arma sus clases de grilla dinámicamente (`grid-cols-${n}`, `col-span-${n}`
  // según labelColumns + nº de opciones + columna de revertir). Sin safelist, JIT solo
  // genera las que aparecen literales en el código y combinaciones como grid-cols-9 se pierden.
  safelist: [
    { pattern: /^grid-cols-([1-9]|1[0-2])$/ },
    { pattern: /^col-span-([1-9]|1[0-2])$/ },
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
      },
      colors: {
        primario: "#233245",
        primarioClaro: "#e9ebec",
        // Rosado bebé mate (Módulo Contabilidad): pasteles sin brillo; sobre 300/400 va texto oscuro (900)
        bebe: {
          50: "#FDF5F6", 100: "#FAEAEC", 200: "#F5D5DA", 300: "#EFC0C8", 400: "#E5A8B3",
          500: "#D18C9B", 600: "#B77083", 700: "#8A4A5C", 800: "#6E3A49", 900: "#4F2733",
        },
      },
    },
  },
  plugins: [],
}
