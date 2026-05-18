import { useDashboardData } from '@/hooks/useDashboardData';
import type { Test } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TestDialog } from '@/components/dialogs/TestDialog';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconSearch, IconPencil, IconTrash,
  IconMail, IconUser, IconInbox, IconX,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0b0c4a966b117e9174b13d';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const { test, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Test | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Test | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Test | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return test;
    return test.filter(r =>
      [r.fields.vorname, r.fields.nachname, r.fields.email, r.fields.nachricht]
        .some(v => v?.toLowerCase().includes(q))
    );
  }, [test, search]);

  // Keep selection in sync after refresh
  const selectedFresh = useMemo(() => {
    if (!selected) return null;
    return test.find(r => r.record_id === selected.record_id) ?? null;
  }, [test, selected]);

  const handleCreate = async (fields: Test['fields']) => {
    await LivingAppsService.createTestEntry(fields);
    fetchAll();
  };

  const handleUpdate = async (fields: Test['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateTestEntry(editRecord.record_id, fields);
    fetchAll();
    setEditRecord(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteTestEntry(deleteTarget.record_id);
    if (selected?.record_id === deleteTarget.record_id) setSelected(null);
    setDeleteTarget(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const withEmail = test.filter(r => r.fields.email).length;
  const withMsg = test.filter(r => r.fields.nachricht).length;

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard
          title="Einträge gesamt"
          value={String(test.length)}
          description="Alle Kontakte"
          icon={<IconUser size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Mit E-Mail"
          value={String(withEmail)}
          description="E-Mail-Adresse vorhanden"
          icon={<IconMail size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Mit Nachricht"
          value={String(withMsg)}
          description="Nachricht hinterlassen"
          icon={<IconInbox size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 min-h-[420px]">
        {/* Left: Contact list */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
              <Input
                placeholder="Suchen…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <Button size="sm" onClick={() => setCreateOpen(true)} className="shrink-0">
              <IconPlus size={15} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Neu</span>
            </Button>
          </div>

          <div className="rounded-2xl border bg-card overflow-hidden flex flex-col">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
                <IconUser size={36} stroke={1.5} />
                <span className="text-sm">Keine Einträge gefunden</span>
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-y-auto max-h-[520px]">
                {filtered.map(r => {
                  const isActive = selectedFresh?.record_id === r.record_id;
                  const fullName = [r.fields.vorname, r.fields.nachname].filter(Boolean).join(' ') || '—';
                  const initials = [r.fields.vorname?.[0], r.fields.nachname?.[0]]
                    .filter(Boolean).join('').toUpperCase() || '?';
                  return (
                    <li
                      key={r.record_id}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                        isActive ? 'bg-primary/8' : 'hover:bg-muted/50'
                      }`}
                      onClick={() => setSelected(r)}
                    >
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}>
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{fullName}</p>
                        <p className="text-xs text-muted-foreground truncate">{r.fields.email ?? 'Keine E-Mail'}</p>
                      </div>
                      {r.fields.nachricht && (
                        <IconMail size={14} className="text-muted-foreground shrink-0" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Detail panel */}
        <div className="rounded-2xl border bg-card overflow-hidden flex flex-col">
          {!selectedFresh ? (
            <div className="flex flex-col items-center justify-center h-full py-16 gap-3 text-muted-foreground">
              <IconUser size={48} stroke={1.5} />
              <p className="text-sm">Wähle einen Kontakt aus</p>
            </div>
          ) : (
            <div className="flex flex-col h-full">
              {/* Detail header */}
              <div className="flex items-start justify-between gap-4 p-5 border-b">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-base shrink-0">
                    {[selectedFresh.fields.vorname?.[0], selectedFresh.fields.nachname?.[0]]
                      .filter(Boolean).join('').toUpperCase() || '?'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold truncate">
                      {[selectedFresh.fields.vorname, selectedFresh.fields.nachname].filter(Boolean).join(' ') || '—'}
                    </h2>
                    {selectedFresh.fields.email && (
                      <a
                        href={`mailto:${selectedFresh.fields.email}`}
                        className="text-sm text-primary hover:underline truncate block"
                      >
                        {selectedFresh.fields.email}
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditRecord(selectedFresh)}
                    title="Bearbeiten"
                  >
                    <IconPencil size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(selectedFresh)}
                    title="Löschen"
                    className="text-destructive hover:text-destructive"
                  >
                    <IconTrash size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelected(null)}
                    title="Schließen"
                  >
                    <IconX size={16} />
                  </Button>
                </div>
              </div>

              {/* Detail fields */}
              <div className="flex-1 p-5 space-y-5 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DetailField label="Vorname" value={selectedFresh.fields.vorname} />
                  <DetailField label="Nachname" value={selectedFresh.fields.nachname} />
                  <DetailField
                    label="E-Mail-Adresse"
                    value={selectedFresh.fields.email}
                    href={selectedFresh.fields.email ? `mailto:${selectedFresh.fields.email}` : undefined}
                  />
                </div>
                {selectedFresh.fields.nachricht && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Nachricht</p>
                    <div className="rounded-xl bg-muted/40 p-4 text-sm whitespace-pre-wrap leading-relaxed">
                      {selectedFresh.fields.nachricht}
                    </div>
                  </div>
                )}
                {!selectedFresh.fields.nachricht && (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm">
                    <IconMail size={16} stroke={1.5} />
                    <span>Keine Nachricht hinterlassen</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      <TestDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        enablePhotoScan={AI_PHOTO_SCAN['Test']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Test']}
      />
      <TestDialog
        open={!!editRecord}
        onClose={() => setEditRecord(null)}
        onSubmit={handleUpdate}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Test']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Test']}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description={`Soll "${[deleteTarget?.fields.vorname, deleteTarget?.fields.nachname].filter(Boolean).join(' ') || 'dieser Eintrag'}" wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DetailField({ label, value, href }: { label: string; value?: string; href?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      {value ? (
        href ? (
          <a href={href} className="text-sm text-primary hover:underline truncate block">{value}</a>
        ) : (
          <p className="text-sm font-medium truncate">{value}</p>
        )
      ) : (
        <p className="text-sm text-muted-foreground">—</p>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <Skeleton className="h-[420px] rounded-2xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte lade die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Repariere...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktiere den Support.</p>}
    </div>
  );
}
