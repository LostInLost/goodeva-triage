import { HealthCard } from '@/features/health/health-card';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <header className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Operations
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Triage service status</h1>
      </header>

      <section className="rounded-xl border bg-card p-6 text-card-foreground">
        <HealthCard />
      </section>
    </main>
  );
}
