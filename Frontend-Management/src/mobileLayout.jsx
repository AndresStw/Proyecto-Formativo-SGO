import { Fragment, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

const viewport = window.matchMedia("(width < 900px)");
const subscribe = (notify) => {
  viewport.addEventListener("change", notify);
  return () => viewport.removeEventListener("change", notify);
};
const getSnapshot = () => viewport.matches;

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

export const mobilePageSize = 5;

export function useMobilePage(total, filter = "", size = mobilePageSize) {
  const [position, setPosition] = useState({ page: 0, filter });
  const last = Math.max(0, Math.ceil(total / size) - 1);
  const page = position.filter === filter ? Math.min(position.page, last) : 0;
  if (position.filter !== filter || position.page !== page) setPosition({ page, filter });

  return {
    start: page * size,
    end: Math.min((page + 1) * size, total),
    total,
    hasPrevious: page > 0,
    hasNext: page < last,
    previous: () => setPosition({ page: page - 1, filter }),
    next: () => setPosition({ page: page + 1, filter }),
  };
}

export function MobilePagination({ start, end, total, hasPrevious, hasNext, previous, next, disabled, label }) {
  if (!hasNext && !hasPrevious) return null;
  return <div className="mobile-pagination" role="group" aria-label={"Páginas de " + label}>
    <button type="button" className="secondary icon-button" aria-label={"Anterior en " + label}
      disabled={disabled || !hasPrevious} onClick={previous}><FiChevronLeft aria-hidden="true" /></button>
    <span role="status">{end > start ? `${start + 1}–${end}${total != null ? ` de ${total}` : ""}` : "Sin resultados"}</span>
    <button type="button" className="secondary icon-button" aria-label={"Siguiente en " + label}
      disabled={disabled || !hasNext} onClick={next}><FiChevronRight aria-hidden="true" /></button>
  </div>;
}

export function MobileEditor({ children, onClose, busy, error }) {
  const mobile = useMobileLayout();
  const panel = useRef(null);

  useEffect(() => {
    if (!mobile) return;
    const dialog = panel.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [mobile]);

  if (!mobile) return children;
  return <dialog className="mobile-editor" ref={panel} aria-label="Formulario de gestión" autoFocus onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    {error && <p className="error" role="alert">{error}</p>}
    {children}
  </dialog>;
}

export function MobileSections({ sections, label }) {
  const mobile = useMobileLayout();
  const id = useId();
  const [selected, setSelected] = useState(0);

  if (!mobile || sections.length === 1) return sections.map(({ name, content }) => <Fragment key={name}>{content}</Fragment>);

  return <>
    <div className="mobile-sections" role="group" aria-label={label}>
      {sections.map(({ name }, index) => <button key={name} type="button" aria-pressed={index === selected}
        aria-controls={id + index} onClick={() => setSelected(index)}>{name}</button>)}
    </div>
    {sections.map(({ name, content }, index) => <section key={name} id={id + index} className="mobile-section"
      aria-label={name} hidden={index !== selected}>
      {content}
    </section>)}
  </>;
}
