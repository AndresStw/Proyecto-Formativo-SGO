import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { matchPath, NavLink, useLocation } from "react-router-dom";
import {
  FaEllipsisH,
  FaHome,
  FaList,
  FaShoppingCart,
  FaUser,
  FaUtensils,
} from "react-icons/fa";
import { getUser, isAuthenticated } from "../services/Auth";
import "../assets/CSS/mobile-nav.css";

export default function MobileNav() {
  const location = useLocation();
  const isCustomer = isAuthenticated() && getUser()?.role === "CLIENTE";
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButton = useRef(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.key]);

  const tabs = [
    ["/", "Inicio", FaHome],
    ["/menu", "Menú", FaUtensils],
    ...(isCustomer
      ? [
          ["/carrito", "Carrito", FaShoppingCart],
          ["/pedidos", "Pedidos", FaList],
        ]
      : [["/login", "Entrar", FaUser]]),
  ];

  const hideAbout = ["/menu", "/login", "/registro"].some(
    (path) => matchPath(path, location.pathname),
  );
  const moreLinks = [
    ...(hideAbout ? [] : [["/nosotros", "Nosotros"]]),
    ...(isCustomer
      ? [["/chat-pedido", "Chat de pedidos"]]
      : [
          ["/registro", "Crear cuenta"],
          ["/recuperar-contrasena", "Recuperar contraseña"],
        ]),
  ];

  const moreActive = moreLinks.some(([path]) => path === location.pathname);

  return createPortal(
    <nav
      className="sgo-mobile-nav"
      aria-label="Navegación móvil"
      onKeyDown={(event) => {
        if (event.key === "Escape" && moreOpen) {
          setMoreOpen(false);
          moreButton.current?.focus();
        }
      }}
    >
      {tabs.map(([path, label, Icon]) => (
        <NavLink key={path} to={path} end>
          <span className="sgo-tab-icon">
            <Icon aria-hidden="true" />
          </span>
          <span>{label}</span>
        </NavLink>
      ))}

      <button
        type="button"
        ref={moreButton}
        aria-expanded={moreOpen}
        aria-controls="sgo-mobile-more"
        className={moreActive ? "sgo-more-active" : undefined}
        onClick={() => setMoreOpen((open) => !open)}
      >
        <span className="sgo-tab-icon">
          <FaEllipsisH aria-hidden="true" />
        </span>
        <span>Más</span>
      </button>

      <div id="sgo-mobile-more" className="sgo-mobile-more" hidden={!moreOpen}>
        {moreLinks.map(([path, label]) => (
          <NavLink key={path} to={path} onClick={() => setMoreOpen(false)}>
            {label}
          </NavLink>
        ))}
      </div>
    </nav>,
    document.body,
  );
}
