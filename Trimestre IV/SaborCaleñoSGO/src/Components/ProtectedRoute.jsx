import { Navigate, Outlet, useLocation } from "react-router-dom";
import { isAuthenticated, getUser } from "../services/Auth";

function ProtectedRoute() {
  const location = useLocation();
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (getUser()?.role !== "CLIENTE") {
    return (
      <p className="container py-4" role="alert">
        Esta página requiere una cuenta de cliente.
      </p>
    );
  }
  return <Outlet />;
}
export default ProtectedRoute;
