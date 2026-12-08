import { HealthCard } from '@/features/health/health-card';
import { DashboardView } from '@/features/dashboard/dashboard-view';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 p-8">
      <header className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Operations
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Incident triage</h1>
        <p className="text-sm text-muted-foreground">
          Umpan pelanggan, hasil triase otomatis, dan status sinkronisasi.
        </p>
      </header>

      <DashboardView />

      <section className="rounded-xl border bg-card p-4 text-card-foreground">
        <HealthCard />
      </section>
    </main>
  );
}
