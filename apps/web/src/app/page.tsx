export default function HomePage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">
          Multi-Agent Studio
        </h1>
        <p className="mt-4 text-lg text-[var(--muted-foreground)]">
          Role-based multi-agent development platform
        </p>
        <div className="mt-8 flex gap-4 justify-center">
          <a
            href="/login"
            className="rounded-lg bg-[var(--primary)] px-6 py-3 text-sm font-medium text-[var(--primary-foreground)] hover:opacity-90"
          >
            Get Started
          </a>
          <a
            href="/workflows"
            className="rounded-lg border border-[var(--border)] px-6 py-3 text-sm font-medium hover:bg-[var(--muted)]"
          >
            Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
