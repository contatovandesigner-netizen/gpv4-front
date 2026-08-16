import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function AppHeader() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  return (
    <header
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "12px 16px",
        borderBottom: "1px solid #e5e7eb",
      }}
    >
      <div>
        <strong>GPV4</strong>
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {location.pathname !== "/dashboard" && (
          <button onClick={() => navigate(-1)}>Voltar</button>
        )}

        <button onClick={handleLogout}>Sair</button>
      </div>
    </header>
  );
}
