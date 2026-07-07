export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4">
      {/* Resplandor de fondo sutil */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% -10%, rgba(59,130,246,0.14), transparent), radial-gradient(ellipse 40% 30% at 80% 110%, rgba(16,185,129,0.08), transparent)",
        }}
      />
      <div className="relative w-full max-w-sm">{children}</div>
    </div>
  );
}
