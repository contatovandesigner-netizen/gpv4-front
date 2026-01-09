// src/App.tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Capa from "./pages/Capa";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Logs from "./pages/Logs";

import RequireAuth from "./contexts/RequireAuth";
import RequireModule from "./contexts/RequireModule";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Público */}
        <Route path="/" element={<Capa />} />
        <Route path="/login" element={<Login />} />

        {/* Protegido por Auth */}
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />

        {/* Protegido por Auth + RBAC (módulo) */}
        <Route
          path="/logs"
          element={
            <RequireAuth>
              <RequireModule module="LOGS">
                <Logs />
              </RequireModule>
            </RequireAuth>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
