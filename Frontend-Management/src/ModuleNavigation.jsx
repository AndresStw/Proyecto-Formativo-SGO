import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { FaEllipsisH, FaTimes } from "react-icons/fa";
import { useMobileLayout } from "./mobileLayout";

const adminShortcuts = ["/admin", "/catalogo", "/usuarios", "/menu-diario"];
const staffShortcuts = ["/", "/caja", "/pedidos", "/mesas", "/catalogo", "/reservas"];

function ModuleLink({ link, role, count, onSelect }) {
  const { href, name, icon: Icon } = link;
  const showCount = count > 0 && (
    (href === "/caja" && role === "CAJERO") || (href === "/pedidos" && role === "MESERO")
  );
  return <NavLink to={href} end={href === "/"} onClick={onSelect}>
    <Icon aria-hidden="true" />
    <span>{name}</span>
    {showCount && <span className="notification-count" aria-label={count + " pedidos"}>{count}</span>}
  </NavLink>;
}

function ModuleLinks({ links, role, count, onSelect }) {
  return (
    <nav className="module-nav" aria-label="Módulos del personal">
      {links.map((link) => <ModuleLink key={link.href} link={link} role={role} count={count} onSelect={onSelect} />)}
    </nav>
  );
}

export function DesktopModules(props) {
  return <aside className="module-sidebar"><ModuleLinks {...props} /></aside>;
}

export function MobileModules({ links, role, count }) {
  const mobile = useMobileLayout();
  const dialog = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!mobile) return;
    dialog.current?.close();
    window.scrollTo(0, 0);
  }, [pathname, mobile]);

  if (!mobile) return null;
  const priorities = links.some(({ href }) => href === "/admin") ? adminShortcuts : staffShortcuts;
  const shortcuts = priorities.map((path) => links.find(({ href }) => href === path)).filter(Boolean).slice(0, 4);
  const other = links.filter((link) => !shortcuts.includes(link));
  const otherActive = other.some(({ href }) => href === pathname);

  return (
    <nav className="mobile-modules" aria-label="Navegación móvil">
      {shortcuts.map((link) => <ModuleLink key={link.href} link={link} role={role} count={count} />)}
      {other.length > 0 && <button type="button" aria-haspopup="dialog" aria-controls="management-tools"
        className={otherActive ? "active" : undefined} onClick={() => dialog.current.showModal()}>
        <FaEllipsisH aria-hidden="true" />
        <span>Más</span>
      </button>}
      {other.length > 0 && <dialog ref={dialog} id="management-tools" className="module-drawer" aria-labelledby="module-drawer-title">
        <header className="drawer-heading">
          <h2 id="module-drawer-title">Herramientas</h2>
          <button type="button" className="icon-button" aria-label="Cerrar herramientas" onClick={() => dialog.current.close()}>
            <FaTimes aria-hidden="true" />
          </button>
        </header>
        <ModuleLinks links={other} role={role} count={count} onSelect={() => dialog.current.close()} />
      </dialog>}
    </nav>
  );
}
