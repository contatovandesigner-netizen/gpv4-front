import type { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
  variant?: "narrow" | "wide";
};

export default function AppShell({ children, variant = "wide" }: AppShellProps) {
  return (
    <div className="app-bg">
      <div className="app-wrap">
        <main className={`app-panel ${variant === "narrow" ? "is-narrow" : "is-wide"}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
