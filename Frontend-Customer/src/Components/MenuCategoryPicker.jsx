import { useEffect, useId, useRef } from "react";

export default function MenuCategoryPicker({ categories, selected, onSelect }) {
  const dialog = useRef(null);
  const title = useId();
  const active = categories.find((category) => category.id === selected);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const panel = dialog.current;
    const closeOnDesktop = (event) => {
      if (!event.matches && panel.open) panel.close();
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  function openPicker() {
    const panel = dialog.current;
    panel.showModal();
    panel.querySelector('[aria-pressed="true"]')?.focus();
  }

  return (
    <div className="menu-category-picker">
      <button
        type="button"
        className="menu-category-trigger"
        aria-haspopup="dialog"
        onClick={openPicker}
      >
        <span>
          <small>Categoría</small>
          <strong>{active?.label ?? "Todos"}</strong>
        </span>
        <span aria-hidden="true">▾</span>
      </button>

      <dialog className="menu-category-sheet" ref={dialog} aria-labelledby={title}>
        <div className="menu-category-sheet-heading">
          <h2 id={title}>Categorías del menú</h2>
          <button
            type="button"
            className="menu-category-close"
            aria-label="Cerrar categorías"
            onClick={() => dialog.current.close()}
          >
            ×
          </button>
        </div>
        <div className="menu-category-options">
          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={selected === category.id}
              onClick={() => {
                dialog.current.close();
                onSelect(category.id);
              }}
            >
              {category.label}
            </button>
          ))}
        </div>
      </dialog>
    </div>
  );
}
