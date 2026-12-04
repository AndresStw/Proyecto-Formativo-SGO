// src/Components/MenuCard.jsx

/*
     Tarjeta que muestra la informacion de un producto del menu.
    - producto: Objeto con los datos del producto 
    - onAgregar: Función que se ejecuta al hacer clic en /Agregar
    - Muestra imagen, nombre, descripcion y precio del producto
    - calificacion, tiempo de preparacion y calorias
    - Boton /Agregars que añade el producto al carrito
*/

import React from "react";
import { PiStarThin } from "react-icons/pi";
import { CiTimer } from "react-icons/ci";
import { FaFire } from "react-icons/fa";
import { imagenPlaceholder, mostrarImagenDeRespaldo } from "../utils/imagenes";
import "../assets/CSS/menu-card.css";

function MenuCard({ producto, onAgregar }) {
  const noDisponible = producto.disponible === false;
  const etiqueta = noDisponible ? "No disponible" : producto.badge;

  return (
    <div className={`menu-card ${noDisponible ? "menu-card--agotado" : ""}`}>
      <div className="menu-card-image">
        <img src={producto.imagen || imagenPlaceholder} alt={producto.nombre} onError={mostrarImagenDeRespaldo} />
        {etiqueta && (
          <span
            className={`menu-card-badge ${noDisponible ? "menu-card-badge--agotado" : ""}`}
          >
            {etiqueta}
          </span>
        )}
      </div>

      <div className="menu-card-body">
        <div className="menu-card-header">
          <h4 className="menu-card-title">{producto.nombre}</h4>
          <span className="menu-card-price">${producto.precio}</span>
        </div>

        <p className="menu-card-desc">{producto.descripcion}</p>

        <div className="menu-card-footer">
          <div className="menu-card-meta">
            <span className="badge-cal">
              <PiStarThin /> {producto.rating || "4.5"}
            </span>
            <span className="badge-cal">
              <CiTimer /> {producto.tiempo || "30min"}
            </span>
            <span className="badge-cal">
              <FaFire /> {producto.calorias || "300"} Kcal
            </span>
          </div>

          <button
            className="btn-agregar"
            disabled={noDisponible || !producto.pedidoDisponible}
            onClick={() => onAgregar(producto)}
          >
            {noDisponible
              ? "No disponible"
              : producto.pedidoDisponible
                ? "Agregar"
                : "Pedido no disponible"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default MenuCard;
