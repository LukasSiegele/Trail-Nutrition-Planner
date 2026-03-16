import { useStore } from '@/store';
import type { AppTab } from '@/types';
import { cn } from '@/lib/utils';

const NAV_TABS: { key: AppTab; label: string; sub: string }[] = [
  { key: 'planner', label: 'Planner', sub: 'Race Nutrition' },
  { key: 'shoes', label: 'Schuhe', sub: 'km Tracker' },
  { key: 'gel', label: 'DIY Gel', sub: 'Calculator' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { tab, setTab } = useStore();

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* ── Top Bar ──────────────────────────────────────────────────────── */}
      <header className="h-12 border-b border-border flex items-stretch shrink-0">
        {/* Logo */}
        <div className="w-48 px-4 flex items-center border-r border-border shrink-0">
          <div>
            <div className="text-[11px] font-bold tracking-tight leading-none">TRAIL NUTRITION</div>
            <div className="text-[9px] text-muted-foreground tracking-widest mt-0.5">V2</div>
          </div>
        </div>

        {/* Nav Tabs */}
        <nav className="flex items-stretch">
          {NAV_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'px-6 flex items-center gap-2 border-r border-border text-left transition-colors',
                tab === t.key
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <div>
                <div className="text-[11px] font-medium leading-none">{t.label}</div>
                <div
                  className={cn(
                    'text-[9px] mt-0.5 leading-none',
                    tab === t.key ? 'text-background/60' : 'text-muted-foreground'
                  )}
                >
                  {t.sub}
                </div>
              </div>
            </button>
          ))}
        </nav>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Info */}
        <div className="px-4 flex items-center text-[9px] text-muted-foreground border-l border-border">
          carb-based · trail running nutrition
        </div>
      </header>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
