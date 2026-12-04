import imagenPlaceholder from "../assets/Img/logos/logo.png";

const imagenes = import.meta.glob(
  "../assets/Img/**/*.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG}",
  { eager: true, query: "?url", import: "default" },
);

function normalizar(value) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

const rutas = Object.entries(imagenes).map(([ruta, url]) => ({
  ruta: ruta.replace("../assets/Img/", ""),
  url,
}));

export const rutasImagenes = rutas
  .filter(({ ruta }) => !/^(logos|fondo)\//i.test(ruta))
  .map(({ ruta }) => "/imagenes/" + ruta);

export { imagenPlaceholder };

export function resolverImagen(rutaDB) {
  if (!rutaDB) return "";
  const ruta = String(rutaDB).trim();
  if (/^https?:\/\//i.test(ruta)) return ruta;

  let limpia = ruta.replace(/\\/g, "/")
    .replace(/^\/?(?:src\/)?(?:assets\/Img|assets|imagenes)\//i, "");
  try {
    limpia = decodeURIComponent(limpia);
  } catch {
    return "";
  }

  const normalizada = normalizar(limpia);
  const archivo = normalizada.split("/").at(-1);
  const exacta = rutas.find((item) => normalizar(item.ruta) === normalizada);
  if (exacta) return exacta.url;

  const candidatos = rutas.filter((item) => normalizar(item.ruta).split("/").at(-1) === archivo);
  return candidatos.length === 1 ? candidatos[0].url : "";
}

export function mostrarImagenDeRespaldo(event) {
  const imagen = event.currentTarget;
  if (imagen.getAttribute("src") !== imagenPlaceholder) imagen.src = imagenPlaceholder;
}
