import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { ZaehlerstandErfassen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ZaehlerstandErfassenDialog } from '@/components/dialogs/ZaehlerstandErfassenDialog';
import {
  IconAlertCircle, IconPlus, IconPencil, IconTrash,
  IconGauge, IconCalendar, IconFlame, IconTrendingUp,
  IconChevronRight, IconRefresh, IconCurrencyEuro,
} from '@tabler/icons-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

export default function DashboardOverview() {
  const {
    zaehlerstandErfassen,
    loading, error, fetchAll,
  } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<ZaehlerstandErfassen | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ZaehlerstandErfassen | null>(null);

  // Sort by date ascending for chart, descending for list
  const sorted = useMemo(() => {
    return [...zaehlerstandErfassen].sort((a, b) => {
      const da = a.fields.ablesedatum ?? '';
      const db = b.fields.ablesedatum ?? '';
      return da.localeCompare(db);
    });
  }, [zaehlerstandErfassen]);

  const sortedDesc = useMemo(() => [...sorted].reverse(), [sorted]);

  const GAS_PRICE_PER_M3 = 10.50;

  // Chart data
  const chartData = useMemo(() => {
    return sorted.map((r) => ({
      datum: r.fields.ablesedatum
        ? format(parseISO(r.fields.ablesedatum), 'dd.MM.yy', { locale: de })
        : '–',
      stand: r.fields.zaehlerstand ?? null,
    }));
  }, [sorted]);

  // Cumulative cost chart data — continues across Zählertausch (negative diffs ignored)
  const costChartData = useMemo(() => {
    let cumulative = 0;
    return sorted.map((r, idx) => {
      const prev = sorted[idx - 1];
      const verbrauch =
        r.fields.zaehlerstand !== undefined && prev?.fields.zaehlerstand !== undefined
          ? r.fields.zaehlerstand - prev.fields.zaehlerstand
          : 0;
      cumulative += Math.max(0, verbrauch) * GAS_PRICE_PER_M3;
      return {
        datum: r.fields.ablesedatum
          ? format(parseISO(r.fields.ablesedatum), 'dd.MM.yy', { locale: de })
          : '–',
        kosten: parseFloat(cumulative.toFixed(2)),
        zaehlertausch: r.fields.kategorie?.key === 'zaehlertausch',
      };
    });
  }, [sorted]);

  // KPIs
  const latest = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  const latestStand = latest?.fields.zaehlerstand;
  const previousStand = previous?.fields.zaehlerstand;
  const lastVerbrauch =
    latestStand !== undefined && previousStand !== undefined
      ? latestStand - previousStand
      : null;

  // Jahresverbrauch: difference between first and last reading
  const firstStand = sorted[0]?.fields.zaehlerstand;
  const jahresverbrauch =
    sorted.length >= 2 && latestStand !== undefined && firstStand !== undefined
      ? latestStand - firstStand
      : null;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteZaehlerstandErfassenEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  const handleEdit = (record: ZaehlerstandErfassen) => {
    setEditRecord(record);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditRecord(null);
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Intent Workflow Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="#/intents/ablesung-erfassen"
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary no-underline"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconGauge size={18} className="text-primary" stroke={1.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">Ablesung erfassen</p>
            <p className="text-xs text-muted-foreground mt-0.5">Geführte Eingabe mit Verbrauchsvorschau</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
        <a
          href="#/intents/zaehlertausch"
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary no-underline"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconRefresh size={18} className="text-primary" stroke={1.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">Zählertausch erfassen</p>
            <p className="text-xs text-muted-foreground mt-0.5">End- und Anfangsstand in einem Schritt</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Gaszähler</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Verbrauch & Ablesungen im Überblick</p>
        </div>
        <Button
          onClick={() => { setEditRecord(null); setDialogOpen(true); }}
          className="shrink-0"
        >
          <IconPlus size={16} className="shrink-0 mr-1.5" />
          <span>Neuer Eintrag</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Aktueller Stand"
          value={latestStand !== undefined ? `${latestStand.toLocaleString('de-DE')} m³` : '–'}
          description={latest ? formatDate(latest.fields.ablesedatum) : 'Noch keine Ablesung'}
          icon={<IconGauge size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Letzter Verbrauch"
          value={lastVerbrauch !== null ? `${lastVerbrauch.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m³` : '–'}
          description={previous ? `seit ${formatDate(previous.fields.ablesedatum)}` : 'Noch keine Vergleichsdaten'}
          icon={<IconFlame size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamt (alle Einträge)"
          value={jahresverbrauch !== null ? `${jahresverbrauch.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m³` : '–'}
          description={sorted.length >= 2 ? `${sorted[0]?.fields.ablesedatum ? formatDate(sorted[0].fields.ablesedatum) : '–'} bis heute` : 'Nicht genug Daten'}
          icon={<IconTrendingUp size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ablesungen"
          value={String(zaehlerstandErfassen.length)}
          description="Einträge gesamt"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Chart */}
      {chartData.length >= 2 ? (
        <div className="rounded-2xl border bg-card p-5 overflow-hidden">
          <h2 className="text-sm font-semibold text-foreground mb-4">Zählerstandverlauf (m³)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gasGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="datum"
                stroke="var(--muted-foreground)"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--muted-foreground)"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={(v) => `${v} m³`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--background)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(val: number) => [`${val.toLocaleString('de-DE')} m³`, 'Zählerstand']}
              />
              <Area
                type="monotone"
                dataKey="stand"
                stroke="var(--primary)"
                strokeWidth={2}
                fill="url(#gasGradient)"
                dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : chartData.length === 1 ? (
        <div className="rounded-2xl border bg-card p-5 text-center text-sm text-muted-foreground">
          Mindestens 2 Ablesungen nötig für den Verlaufsgraph.
        </div>
      ) : null}

      {/* Cumulative Cost Chart */}
      {costChartData.length >= 2 ? (
        <div className="rounded-2xl border bg-card p-5 overflow-hidden">
          <div className="flex items-center gap-2 mb-4">
            <IconCurrencyEuro size={16} className="text-primary shrink-0" />
            <h2 className="text-sm font-semibold text-foreground">
              Aufsummierte Gaskosten gesamt (10,50 € / m³)
            </h2>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={costChartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-2, #f59e0b)" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="var(--chart-2, #f59e0b)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="datum"
                stroke="var(--muted-foreground)"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--muted-foreground)"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(v) => `${v.toLocaleString('de-DE')} €`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--background)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(val: number) => [
                  `${val.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
                  'Gesamtkosten',
                ]}
              />
              <Area
                type="monotone"
                dataKey="kosten"
                stroke="var(--chart-2, #f59e0b)"
                strokeWidth={2}
                fill="url(#costGradient)"
                dot={{ r: 3, fill: 'var(--chart-2, #f59e0b)', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      {/* Readings List */}
      <div className="rounded-2xl border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Alle Ablesungen</h2>
          <span className="text-xs text-muted-foreground">{zaehlerstandErfassen.length} Einträge</span>
        </div>

        {sortedDesc.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <IconGauge size={48} className="text-muted-foreground" stroke={1.5} />
            <p className="text-sm text-muted-foreground">Noch keine Ablesungen vorhanden.</p>
            <Button size="sm" onClick={() => { setEditRecord(null); setDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1.5" />
              Erste Ablesung erfassen
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {sortedDesc.map((record, idx) => {
              const prev = sortedDesc[idx + 1]; // next older entry
              const verbrauch =
                record.fields.zaehlerstand !== undefined &&
                prev?.fields.zaehlerstand !== undefined
                  ? record.fields.zaehlerstand - prev.fields.zaehlerstand
                  : null;

              return (
                <div
                  key={record.record_id}
                  className="px-5 py-4 flex items-center gap-3 hover:bg-muted/40 transition-colors"
                >
                  {/* Date + Stand */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">
                        {record.fields.zaehlerstand !== undefined
                          ? `${record.fields.zaehlerstand.toLocaleString('de-DE')} m³`
                          : '–'}
                      </span>
                      {idx === 0 && (
                        <Badge variant="default" className="text-xs px-1.5 py-0.5">Aktuell</Badge>
                      )}
                      {record.fields.kategorie && (
                        <Badge variant="outline" className="text-xs px-1.5 py-0.5">
                          {record.fields.kategorie.label}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      <span className="text-xs text-muted-foreground">
                        {record.fields.ablesedatum ? formatDate(record.fields.ablesedatum) : '–'}
                      </span>
                      {verbrauch !== null && (
                        <span className="text-xs text-muted-foreground">
                          +{verbrauch.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m³ Verbrauch
                        </span>
                      )}
                      {record.fields.bemerkung && (
                        <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                          {record.fields.bemerkung}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleEdit(record)}
                      title="Bearbeiten"
                    >
                      <IconPencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(record)}
                      title="Löschen"
                    >
                      <IconTrash size={15} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <ZaehlerstandErfassenDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateZaehlerstandErfassenEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createZaehlerstandErfassenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['ZaehlerstandErfassen']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Ablesung löschen"
        description={
          deleteTarget
            ? `Ablesung vom ${formatDate(deleteTarget.fields.ablesedatum)} (${deleteTarget.fields.zaehlerstand?.toLocaleString('de-DE') ?? '–'} m³) wirklich löschen?`
            : ''
        }
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
