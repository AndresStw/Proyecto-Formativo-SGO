import DemoNotice from "./demo/DemoNotice";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import "./App.css";
import "./assets/CSS/global.css";
import "./assets/CSS/globalColor.css";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "./assets/CSS/customer-mobile.css";
import "./assets/CSS/page-fit.css";
import "./assets/CSS/customer-desktop.css";
import "./assets/CSS/customer-interactions.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <DemoNotice />
    <App />
  </StrictMode>,
);
