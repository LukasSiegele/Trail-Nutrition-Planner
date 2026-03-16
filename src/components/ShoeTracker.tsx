import { useState } from 'react';
import { useStore } from '@/store';
import type { Shoe, ShoeEntry } from '@/types';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

function genId() {
  return `shoe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function totalKm(shoe: Shoe) {
  return shoe.entries.reduce((s, e) => s + e.km, 0);
}

function shoeStatus(km: number, limit: number): 'ok' | 'warn' | 'critical' {
  const pct = limit > 0 ? km / limit : 0;
  return pct >= 0.9 ? 'critical' : pct >= 0.7 ? 'warn' : 'ok';
}

export function ShoeTracker() {
  const { shoes, addShoe, updateShoe, deleteShoe, addShoeEntry, deleteShoeEntry } = useStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddShoe, setShowAddShoe] = useState(false);

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Shoe List ─────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-3 border-b border-border shrink-0 flex items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
            Schuhe · {shoes.length}
          </span>
          <Button variant="outline" size="sm" onClick={() => setShowAddShoe(true)}>
            <Plus className="h-3 w-3" />
            Neuer Schuh
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-3">
            {shoes.length === 0 && !showAddShoe && (
              <div className="text-center py-16 text-[11px] text-muted-foreground">
                Noch keine Schuhe angelegt.
              </div>
            )}

            {showAddShoe && (
              <AddShoeForm
                onSave={(shoe) => { addShoe(shoe); setShowAddShoe(false); }}
                onCancel={() => setShowAddShoe(false)}
              />
            )}

            {shoes.map((shoe) => (
              <ShoeCard
                key={shoe.id}
                shoe={shoe}
                expanded={expandedId === shoe.id}
                onToggle={() => setExpandedId(expandedId === shoe.id ? null : shoe.id)}
                onUpdate={(p) => updateShoe(shoe.id, p)}
                onDelete={() => deleteShoe(shoe.id)}
                onAddEntry={(e) => addShoeEntry(shoe.id, e)}
                onDeleteEntry={(eid) => deleteShoeEntry(shoe.id, eid)}
              />
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* ── Right: Total Overview ─────────────────────────────────────────── */}
      {shoes.length > 0 && (
        <aside className="w-56 shrink-0 border-l border-border flex flex-col">
          <div className="px-4 py-2.5 border-b border-border">
            <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
              Übersicht
            </div>
          </div>
          <div className="p-4 space-y-4">
            {shoes.map((shoe) => {
              const km = totalKm(shoe);
              const pct = shoe.km_limit > 0 ? Math.min(100, (km / shoe.km_limit) * 100) : 0;
              const status = shoeStatus(km, shoe.km_limit);
              return (
                <div key={shoe.id}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-[10px] font-medium truncate max-w-[120px]">{shoe.name}</div>
                    <div className="flex items-center gap-1">
                      {status !== 'ok' && (
                        <AlertCircle className={cn('h-3 w-3', status === 'warn' ? 'text-amber-500' : 'text-red-500')} />
                      )}
                      <span className="text-[10px] tabular-nums font-medium">{km.toFixed(0)}</span>
                      <span className="text-[9px] text-muted-foreground">/ {shoe.km_limit}km</span>
                    </div>
                  </div>
                  <div className="h-1 bg-muted overflow-hidden">
                    <div
                      className={cn('h-full', status === 'ok' ? 'bg-foreground' : status === 'warn' ? 'bg-amber-500' : 'bg-red-500')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{shoe.brand}</div>
                </div>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}

// ─── Add Shoe Form ────────────────────────────────────────────────────────────

function AddShoeForm({ onSave, onCancel }: { onSave: (s: Shoe) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [limit, setLimit] = useState('800');

  function handleSave() {
    if (!name.trim()) return;
    onSave({
      id: genId(),
      name: name.trim(),
      brand: brand.trim(),
      km_limit: parseFloat(limit) || 800,
      entries: [],
      created: new Date().toISOString(),
    });
  }

  return (
    <div className="border border-border p-4 space-y-3">
      <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
        Neuer Schuh
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[9px] text-muted-foreground uppercase tracking-wider">Name *</label>
          <input
            className="w-full bg-transparent border border-border px-2 py-1.5 text-[11px] outline-none focus:border-foreground"
            placeholder="z.B. Speedgoat 5"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[9px] text-muted-foreground uppercase tracking-wider">Marke</label>
          <input
            className="w-full bg-transparent border border-border px-2 py-1.5 text-[11px] outline-none focus:border-foreground"
            placeholder="z.B. HOKA"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1 w-40">
        <label className="text-[9px] text-muted-foreground uppercase tracking-wider">km-Limit</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            className="w-full bg-transparent border border-border px-2 py-1.5 text-[11px] outline-none focus:border-foreground tabular-nums"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
          <span className="text-[10px] text-muted-foreground">km</span>
        </div>
      </div>
      <div className="flex gap-2">
        <Button onClick={handleSave} disabled={!name.trim()}>Speichern</Button>
        <Button variant="ghost" onClick={onCancel}>Abbrechen</Button>
      </div>
    </div>
  );
}

// ─── Shoe Card ────────────────────────────────────────────────────────────────

function ShoeCard({
  shoe, expanded, onToggle, onUpdate, onDelete, onAddEntry, onDeleteEntry,
}: {
  shoe: Shoe;
  expanded: boolean;
  onToggle: () => void;
  onUpdate: (p: Partial<Shoe>) => void;
  onDelete: () => void;
  onAddEntry: (e: ShoeEntry) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const [addKm, setAddKm] = useState('');
  const [addNote, setAddNote] = useState('');
  const [editLimit, setEditLimit] = useState(false);
  const [limitVal, setLimitVal] = useState(String(shoe.km_limit));

  const km = totalKm(shoe);
  const pct = shoe.km_limit > 0 ? Math.min(100, (km / shoe.km_limit) * 100) : 0;
  const status = shoeStatus(km, shoe.km_limit);

  function handleAddKm() {
    const val = parseFloat(addKm);
    if (!val || val <= 0) return;
    onAddEntry({
      id: genId(),
      date: new Date().toISOString().slice(0, 10),
      km: val,
      note: addNote.trim() || undefined,
    });
    setAddKm('');
    setAddNote('');
  }

  return (
    <div className="border border-border">
      {/* Card Header */}
      <div
        className="px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={onToggle}
      >
        {expanded ? <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold">{shoe.name}</span>
            {shoe.brand && <span className="text-[10px] text-muted-foreground">{shoe.brand}</span>}
            {status !== 'ok' && (
              <AlertCircle className={cn('h-3 w-3', status === 'warn' ? 'text-amber-500' : 'text-red-500')} />
            )}
          </div>
          <div className="mt-1.5 h-1 bg-muted overflow-hidden">
            <div
              className={cn('h-full transition-all', status === 'ok' ? 'bg-foreground' : status === 'warn' ? 'bg-amber-500' : 'bg-red-500')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[13px] font-bold tabular-nums">{km.toFixed(0)}</div>
          <div className="text-[9px] text-muted-foreground">/ {shoe.km_limit}km</div>
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="border-t border-border px-4 py-3 space-y-4">
          {/* Quick add km */}
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
              km hinzufügen
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                className="w-24 bg-transparent border border-border px-2 py-1.5 text-[11px] outline-none focus:border-foreground tabular-nums"
                placeholder="km"
                value={addKm}
                onChange={(e) => setAddKm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddKm()}
              />
              <input
                className="flex-1 bg-transparent border border-border px-2 py-1.5 text-[11px] outline-none focus:border-foreground"
                placeholder="Notiz (optional)"
                value={addNote}
                onChange={(e) => setAddNote(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddKm()}
              />
              <Button size="sm" onClick={handleAddKm} disabled={!addKm || parseFloat(addKm) <= 0}>
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Log entries */}
          {shoe.entries.length > 0 && (
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                Einträge
              </div>
              <div className="space-y-px max-h-48 overflow-y-auto">
                {[...shoe.entries].reverse().map((entry) => (
                  <div key={entry.id} className="flex items-center gap-3 py-1.5 group">
                    <span className="text-[9px] text-muted-foreground tabular-nums w-20 shrink-0">{entry.date}</span>
                    <span className="text-[11px] font-medium tabular-nums w-16 shrink-0">{entry.km.toFixed(1)} km</span>
                    {entry.note && <span className="text-[10px] text-muted-foreground truncate flex-1">{entry.note}</span>}
                    <button
                      onClick={() => onDeleteEntry(entry.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground ml-auto shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings */}
          <div className="flex items-center gap-4 pt-1 border-t border-border">
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Limit</span>
              {editLimit ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    className="w-20 bg-transparent border border-border px-2 py-0.5 text-[11px] outline-none focus:border-foreground tabular-nums"
                    value={limitVal}
                    onChange={(e) => setLimitVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { onUpdate({ km_limit: parseFloat(limitVal) || shoe.km_limit }); setEditLimit(false); }
                      if (e.key === 'Escape') setEditLimit(false);
                    }}
                    autoFocus
                  />
                  <span className="text-[9px] text-muted-foreground">km</span>
                  <button className="text-[9px] text-muted-foreground hover:text-foreground" onClick={() => { onUpdate({ km_limit: parseFloat(limitVal) || shoe.km_limit }); setEditLimit(false); }}>✓</button>
                </div>
              ) : (
                <button className="text-[11px] font-medium tabular-nums hover:underline" onClick={() => { setLimitVal(String(shoe.km_limit)); setEditLimit(true); }}>
                  {shoe.km_limit} km
                </button>
              )}
            </div>
            <button
              onClick={onDelete}
              className="ml-auto text-[9px] text-muted-foreground hover:text-red-500 uppercase tracking-wider transition-colors"
            >
              Löschen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
