import { useRef, useState, useSyncExternalStore } from "react";
import MenuCard from "./MenuCard";
import "../assets/CSS/menu-browse.css";

const MOBILE_LAYOUT = "(max-width: 768px)";
const PAGE_SIZE = 4;

function subscribe(callback) {
  const media = window.matchMedia(MOBILE_LAYOUT);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function isMobileLayout() {
  return window.matchMedia(MOBILE_LAYOUT).matches;
}

export default function MenuResults({
  products,
  categoryLabel,
  loading,
  isLoggedIn,
  onAdd,
}) {
  const mobile = useSyncExternalStore(subscribe, isMobileLayout, () => false);
  const [page, setPage] = useState(0);
  const heading = useRef(null);

  const pages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const start = currentPage * PAGE_SIZE;
  const visible = mobile ? products.slice(start, start + PAGE_SIZE) : products;
  const pending = mobile && loading;
  const gridClass = isLoggedIn
    ? "menu-grid grid-with-cart"
    : "menu-grid grid-full";
  const range = [
    start + 1,
    "–",
    start + visible.length,
    " de ",
    products.length,
  ].join("");

  function changePage(next) {
    setPage(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <section aria-busy={pending}>
      {mobile && (
        <div className="menu-results-heading">
          <h3 ref={heading} tabIndex={-1}>
            {categoryLabel}
          </h3>
          <span role="status">
            {pending ? "Actualizando…" : products.length ? range : "0 platos"}
          </span>
        </div>
      )}

      {!pending && (
        <div className={gridClass}>
          {visible.length === 0 ? (
            <div className="menu-empty text-center py-4">
              <p className="text-muted">
                No hay platos que coincidan con la búsqueda
              </p>
            </div>
          ) : (
            visible.map((product) => (
              <MenuCard key={product.id} producto={product} onAgregar={onAdd} />
            ))
          )}
        </div>
      )}

      {mobile && !pending && pages > 1 && (
        <nav className="menu-pagination" aria-label="Páginas de platos">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => changePage(currentPage - 1)}
          >
            Anterior
          </button>
          <span>
            Página {currentPage + 1} de {pages}
          </span>
          <button
            type="button"
            disabled={currentPage === pages - 1}
            onClick={() => changePage(currentPage + 1)}
          >
            Siguiente
          </button>
        </nav>
      )}
    </section>
  );
}
