// src/pages/Logs.tsx
export default function Logs() {
  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 24,
        background: "#f5e0a3",
        color: "#111",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 32 }}>Logs</h1>
      <p style={{ marginTop: 12, fontSize: 16 }}>
        Se você está vendo esta página, a permissão do módulo <b>LOGS</b> passou no guard.
      </p>
    </div>
  );
}
