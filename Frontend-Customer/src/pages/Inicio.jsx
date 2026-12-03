import { Link } from "react-router-dom";
import { FaArrowRight } from "react-icons/fa";
import "../assets/CSS/inicio.css";

function Inicio() {
  return (
    <main>
      <section className="hero-section">
        <div className="hero-overlay"></div>
        <div className="hero-content container">
          <h1 className="hero-title">
            <span className="hero-highlight">Sabor Caleño</span>
            <br />
            La autenticidad del sabor valluno
          </h1>
          <p className="hero-subtitle">
            Descubre los platos tradicionales del Valle del Cauca, preparados
            con pasión y la mejor sazón.
          </p>

          <div className="hero-actions">
            <Link to="/menu" className="btn-primary-custom">
              <span>Ver menú</span>
              <FaArrowRight aria-hidden="true" />
            </Link>
            <Link to="/nosotros" className="btn-outline-custom">
              <span>Conócenos</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="features-section container">
        <div className="row g-4">
          <div className="col-md-4">
            <div className="feature-card">
              <i className="fa-solid fa-utensils feature-icon"></i>
              <h4>Platos Auténticos</h4>
              <p>Recetas tradicionales del Valle del Cauca</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="feature-card">
              <i className="fa-solid fa-truck feature-icon"></i>
              <h4>Delivery Rápido</h4>
              <p>Recibe tu pedido en la comodidad de tu hogar</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="feature-card">
              <i className="fa-solid fa-star feature-icon"></i>
              <h4>Calidad Garantizada</h4>
              <p>Ingredientes frescos y sazón inigualable</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Inicio;
