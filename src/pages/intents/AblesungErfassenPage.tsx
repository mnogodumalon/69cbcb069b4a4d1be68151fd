import { useState, useEffect, useMemo } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService } from '@/services/livingAppsService';
import { LOOKUP_OPTIONS } from '@/types/app';
import type { ZaehlerstandErfassen } from '@/types/app';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconGauge,
  IconFlame,
  IconCheck,
  IconArrowRight,
  IconArrowLeft,
  IconAlertTriangle,
  IconCalendar,
  IconTrendingUp,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Letzter Stand' },
  { label: 'Neue Ablesung' },
  { label: 'Bestätigung' },
];

const kategoriOptions = LOOKUP_OPTIONS['zaehlerstand_erfassen']?.kategorie ?? [];

function getKategorieLabel(key: string | undefined): string {
  if (!key) return '—';
  const opt = kategoriOptions.find((o) => o.key === key);
  return opt ? opt.label : key;
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  return Math.round(Math.abs((b - a) / (1000 * 60 * 60 * 24)));
}

function sortByDateDesc(records: ZaehlerstandErfassen[]): ZaehlerstandErfassen[] {
  return [...records].sort((a, b) => {
    const da = a.fields.ablesedatum ?? '';
    const db = b.fields.ablesedatum ?? '';
    return db.localeCompare(da);
  });
}

export default function AblesungErfassenPage() {
  const { zaehlerstandErfassen, loading, error, fetchAll } = useDashboardData();

  const [currentStep, setCurrentStep] = useState(1);
  const [ablesedatum, setAblesedatum] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [zaehlerstand, setZaehlerstand] = useState<string>('');
  const [kategorie, setKategorie] = useState<string>('jahresablesung');
  const [bemerkung, setBemerkung] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savedRecord, setSavedRecord] = useState<{
    zaehlerstand: number;
    ablesedatum: string;
    kategorie: string;
  } | null>(null);

  // Deep-link: read ?step= from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const urlStep = parseInt(params.get('step') ?? '', 10);
    if (urlStep >= 1 && urlStep <= 3) {
      setCurrentStep(urlStep);
    }
  }, []);

  const sortedRecords = useMemo(() => sortByDateDesc(zaehlerstandErfassen), [zaehlerstandErfassen]);
  const latestRecord = sortedRecords[0] ?? null;
  const recentThree = sortedRecords.slice(0, 3);

  const newValueNum = zaehlerstand !== '' ? parseFloat(zaehlerstand) : null;
  const lastValue = latestRecord?.fields.zaehlerstand ?? null;
  const lastDate = latestRecord?.fields.ablesedatum ?? null;

  const verbrauch = newValueNum !== null && lastValue !== null ? newValueNum - lastValue : null;
  const tage = ablesedatum && lastDate ? daysBetween(lastDate, ablesedatum) : null;
  const proTag =
    verbrauch !== null && tage !== null && tage > 0
      ? verbrauch / tage
      : null;

  const isValueTooLow =
    newValueNum !== null && lastValue !== null && newValueNum < lastValue;

  async function handleSave() {
    if (newValueNum === null) return;
    setSaving(true);
    try {
      await LivingAppsService.createZaehlerstandErfassenEntry({
        ablesedatum,
        zaehlerstand: newValueNum,
        kategorie,
        bemerkung: bemerkung || undefined,
      });
      await fetchAll();
      setSavedRecord({
        zaehlerstand: newValueNum,
        ablesedatum,
        kategorie,
      });
      setCurrentStep(3);
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setAblesedatum(new Date().toISOString().split('T')[0]);
    setZaehlerstand('');
    setKategorie('jahresablesung');
    setBemerkung('');
    setSavedRecord(null);
    setCurrentStep(1);
  }

  return (
    <IntentWizardShell
      title="Ablesung erfassen"
      subtitle="Erfasse deinen aktuellen Gaszählerstand in drei Schritten"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Letzter Stand */}
      {currentStep === 1 && (
        <div className="space-y-4">
          {/* Latest reading highlight */}
          {latestRecord ? (
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="bg-primary/5 border-b px-5 py-3 flex items-center gap-2">
                <IconGauge size={18} className="text-primary shrink-0" stroke={2} />
                <span className="font-semibold text-sm">Letzte Ablesung</span>
              </div>
              <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">Datum</span>
                  <span className="text-base font-semibold">
                    {formatDate(latestRecord.fields.ablesedatum)}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">Zählerstand</span>
                  <span className="text-2xl font-bold text-primary">
                    {latestRecord.fields.zaehlerstand?.toLocaleString('de-DE') ?? '—'}
                    <span className="text-base font-normal text-muted-foreground ml-1">m³</span>
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">Kategorie</span>
                  <span className="text-base font-semibold">
                    {latestRecord.fields.kategorie?.label ?? getKategorieLabel(latestRecord.fields.kategorie as unknown as string)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                  <IconGauge size={22} className="text-muted-foreground" stroke={1.5} />
                </div>
                <p className="font-semibold text-foreground">Noch keine Ablesungen</p>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Noch keine Ablesungen vorhanden – erfasse jetzt deine erste Ablesung.
                </p>
              </div>
            </div>
          )}

          {/* Recent readings mini list */}
          {recentThree.length > 0 && (
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="px-5 py-3 border-b flex items-center gap-2">
                <IconCalendar size={16} className="text-muted-foreground shrink-0" stroke={2} />
                <span className="text-sm font-semibold">Letzte {recentThree.length} Ablesungen</span>
              </div>
              <div className="divide-y">
                {recentThree.map((r) => (
                  <div
                    key={r.record_id}
                    className="px-5 py-3 flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="text-sm font-medium truncate">
                        {formatDate(r.fields.ablesedatum)}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        {r.fields.kategorie?.label ?? getKategorieLabel(r.fields.kategorie as unknown as string)}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-sm tabular-nums">
                      {r.fields.zaehlerstand?.toLocaleString('de-DE') ?? '—'} m³
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              onClick={() => setCurrentStep(2)}
              className="gap-2"
              size="lg"
            >
              Weiter zur Eingabe
              <IconArrowRight size={16} stroke={2} />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Neue Ablesung */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="bg-primary/5 border-b px-5 py-3 flex items-center gap-2">
              <IconFlame size={18} className="text-primary shrink-0" stroke={2} />
              <span className="font-semibold text-sm">Neue Ablesung eingeben</span>
            </div>
            <div className="px-5 py-5 space-y-5">
              {/* Ablesedatum */}
              <div className="space-y-2">
                <Label htmlFor="ablesedatum-input">Ablesedatum</Label>
                <Input
                  id="ablesedatum-input"
                  type="date"
                  value={ablesedatum}
                  onChange={(e) => setAblesedatum(e.target.value)}
                  className="w-full"
                />
              </div>

              {/* Zaehlerstand */}
              <div className="space-y-2">
                <Label htmlFor="zaehlerstand-input">
                  Zählerstand (m³)
                </Label>
                <Input
                  id="zaehlerstand-input"
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder="z.B. 12345.678"
                  value={zaehlerstand}
                  onChange={(e) => setZaehlerstand(e.target.value)}
                  className="w-full"
                />
                {isValueTooLow && (
                  <div className="flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-800 px-3 py-2">
                    <IconAlertTriangle
                      size={15}
                      className="text-orange-500 shrink-0"
                      stroke={2}
                    />
                    <span className="text-xs text-orange-700 dark:text-orange-400">
                      Neuer Stand ist kleiner als der letzte Stand (
                      {lastValue?.toLocaleString('de-DE')} m³).
                    </span>
                  </div>
                )}
              </div>

              {/* Kategorie */}
              <div className="space-y-2">
                <Label htmlFor="kategorie-select">Kategorie</Label>
                <Select value={kategorie} onValueChange={setKategorie}>
                  <SelectTrigger id="kategorie-select" className="w-full">
                    <SelectValue placeholder="Auswählen..." />
                  </SelectTrigger>
                  <SelectContent>
                    {kategoriOptions.map((opt) => (
                      <SelectItem key={opt.key} value={opt.key}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Bemerkung */}
              <div className="space-y-2">
                <Label htmlFor="bemerkung-input">
                  Bemerkung{' '}
                  <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Textarea
                  id="bemerkung-input"
                  placeholder="Optionale Bemerkung..."
                  value={bemerkung}
                  onChange={(e) => setBemerkung(e.target.value)}
                  rows={3}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Live consumption preview */}
          {newValueNum !== null && !isNaN(newValueNum) && latestRecord && (
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="bg-muted/40 border-b px-5 py-3 flex items-center gap-2">
                <IconTrendingUp size={16} className="text-muted-foreground shrink-0" stroke={2} />
                <span className="text-sm font-semibold">Verbrauchsvorschau</span>
              </div>
              <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Verbrauch seit letzter Ablesung</span>
                  <span className={`text-lg font-bold ${isValueTooLow ? 'text-orange-500' : 'text-primary'}`}>
                    {verbrauch !== null ? verbrauch.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : '—'} m³
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Tage seit letzter Ablesung</span>
                  <span className="text-lg font-bold">
                    {tage !== null ? tage : '—'}{' '}
                    <span className="text-sm font-normal text-muted-foreground">Tage</span>
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Ø Verbrauch pro Tag</span>
                  <span className="text-lg font-bold">
                    {proTag !== null
                      ? proTag.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
                      : '—'}{' '}
                    <span className="text-sm font-normal text-muted-foreground">m³/Tag</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              className="gap-2"
            >
              <IconArrowLeft size={16} stroke={2} />
              Zurück
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || zaehlerstand === '' || !ablesedatum}
              className="gap-2"
              size="lg"
            >
              {saving ? (
                'Wird gespeichert...'
              ) : (
                <>
                  <IconCheck size={16} stroke={2} />
                  Speichern &amp; Bestätigen
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Bestätigung */}
      {currentStep === 3 && savedRecord && (
        <div className="space-y-4">
          {/* Success banner */}
          <div className="rounded-2xl border border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800 overflow-hidden">
            <div className="px-5 py-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center shrink-0">
                <IconCheck size={20} className="text-green-600 dark:text-green-400" stroke={2.5} />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-green-800 dark:text-green-300">
                  Ablesung erfolgreich gespeichert!
                </p>
                <p className="text-sm text-green-700 dark:text-green-400 truncate">
                  {formatDate(savedRecord.ablesedatum)} – {getKategorieLabel(savedRecord.kategorie)}
                </p>
              </div>
            </div>
          </div>

          {/* Summary card */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="border-b px-5 py-3 flex items-center gap-2">
              <IconGauge size={18} className="text-primary shrink-0" stroke={2} />
              <span className="font-semibold text-sm">Zusammenfassung</span>
            </div>
            <div className="px-5 py-5 space-y-4">
              {/* New reading */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">
                    Neuer Zählerstand
                  </span>
                  <span className="text-2xl font-bold text-primary">
                    {savedRecord.zaehlerstand.toLocaleString('de-DE')}
                    <span className="text-base font-normal text-muted-foreground ml-1">m³</span>
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">
                    Ablesedatum
                  </span>
                  <span className="text-base font-semibold">
                    {formatDate(savedRecord.ablesedatum)}
                  </span>
                </div>
              </div>

              {/* Consumption stats */}
              {lastValue !== null && lastDate !== null && (() => {
                const v = savedRecord.zaehlerstand - lastValue;
                const d = daysBetween(lastDate, savedRecord.ablesedatum);
                const avg = d > 0 ? v / d : null;
                const annual = avg !== null ? avg * 365 : null;
                return (
                  <div className="rounded-xl border bg-muted/30 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">Gesamtverbrauch</span>
                      <span className="text-lg font-bold">
                        {v.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                        <span className="text-sm font-normal text-muted-foreground ml-1">m³</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">Ø pro Tag</span>
                      <span className="text-lg font-bold">
                        {avg !== null
                          ? avg.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
                          : '—'}
                        <span className="text-sm font-normal text-muted-foreground ml-1">m³/Tag</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">Hochgerechnet (Jahr)</span>
                      <span className="text-lg font-bold">
                        {annual !== null
                          ? annual.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                          : '—'}
                        <span className="text-sm font-normal text-muted-foreground ml-1">m³/Jahr</span>
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3">
            <a
              href="#/"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Zur Übersicht
            </a>
            <Button onClick={handleReset} className="gap-2" size="lg">
              <IconRefresh size={16} stroke={2} />
              Neue Ablesung erfassen
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
