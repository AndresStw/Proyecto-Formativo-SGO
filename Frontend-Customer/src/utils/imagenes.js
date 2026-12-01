// src/utils/imagenes.js
// Vite carga TODAS las imágenes de src/assets/Img como URLs al iniciar.
const imagenes = import.meta.glob(
  "../assets/Img/**/*.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG}",
  { eager: true, as: "url" }
);

/**
 * Convierte la ruta de la DB ("/imagenes/platos/x.png" o
 * "/assets/Img/platos/x.png") en la URL real que Vite generó.
 */
export function resolverImagen(rutaDB) {
  if (!rutaDB) return "";
  if (/^https:\/\//i.test(rutaDB)) return rutaDB;

  const limpia = String(rutaDB)
    .replace(/\\/g, "/")
    .replace(/^\/?(?:assets\/Img|assets|imagenes)\//i, "");

  // key que usa import.meta.glob (relativa a src/utils/)
  const key = `../assets/Img/${limpia}`;

  return imagenes[key] || "";
}