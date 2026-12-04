import { demoMode } from "./demo/config";
import MobileNav from "./Components/MobileNav.jsx";
// src/App.jsx
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import Header from "./Components/Header";
import Footer from "./Components/Footer";
import Inicio from "./pages/Inicio";
import Menu from "./pages/Menu";
import Login from "./pages/Login";
import Registro from "./pages/Registro";
import Carrito from "./pages/Carrito";
import Nosotros from "./pages/Nosotros";
import Perfil from "./pages/Perfil";
import Pedidos from "./pages/Pedidos";
import PlacingOrder from "./pages/PlacingOrder";
import ChatPedido from "./pages/ChatPedido";
import ProtectedRoute from "./Components/ProtectedRoute";
import Reservas from "./pages/Reservas";
import RecuperarClave from "./pages/RecuperarClave";

function App() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={demoMode ? <Navigate to="/login" replace /> : <Registro />} />
        <Route path="/carrito" element={<Carrito />} />
        <Route path="/nosotros" element={<Nosotros />} />
        <Route path="/recuperar-contrasena" element={demoMode ? <Navigate to="/login" replace /> : <RecuperarClave />} />
        <Route
          path="/reset-password"
          element={demoMode ? <Navigate to="/login" replace /> : <RecuperarClave restablecer />}
        />
        <Route element={<ProtectedRoute />}>
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/placing-order" element={<PlacingOrder />} />
          <Route path="/reservas" element={<Reservas />} />
          <Route path="/chat-pedido" element={<ChatPedido />} />
        </Route>
      </Routes>
      <Footer />
      <MobileNav />
    </BrowserRouter>
  );
}

export default App;
