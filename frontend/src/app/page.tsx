import { Activity } from 'lucide-react';
import { DashboardView } from '@/features/dashboard/dashboard-view';
import { HealthCard } from '@/features/health/health-card';
import { SimulatorForm } from '@/features/simulator/simulator-form';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-primary/10 bg-primary/[0.045]">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-start justify-between gap-4 px-5 py-6 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_1px_3px_rgba(30,27,75,0.3)]">
              <Activity className="size-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Incident triage</h1>
              <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
                Pesan pelanggan dipilah otomatis, lalu disinkronkan ke kanal operasional.
              </p>
            </div>
          </div>
          <HealthCard />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">
        <div className="mb-6">
          <SimulatorForm />
        </div>
        <DashboardView />
      </main>
    </div>
  );
}
