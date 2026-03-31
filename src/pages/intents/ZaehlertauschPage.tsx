import { useState, useEffect } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import type { ZaehlerstandErfassen } from '@/types/app';
import {
  IconArrowRight,
  IconCheck,
  IconRefresh,
  IconGauge,
  IconInfoCircle,
  IconAlertTriangle,
  IconHome,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Alter Zähler' },
  { label: 'Neuer Zähler' },
  { label: 'Abschluss' },
];

export default function ZaehlertauschPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const [readings, setReadings] = useState<ZaehlerstandErfassen[]>([]);
  const [lastReading, setLastReading] = useState<ZaehlerstandErfassen | null>(null);

  // Step 1 fields
  const [tauschDatum, setTauschDatum] = useState<string>(new Date().toISOString().split('T')[0]);
  const [altZaehlerstand, setAltZaehlerstand] = useState<string>('');
  const [altBemerkung, setAltBemerkung] = useState<string>('');

  // Step 2 fields
  const [neuZaehlerstand, setNeuZaehlerstand] = useState<string>('');
  const [neuBemerkung, setNeuBemerkung] = useState<string>('');

  // Step 3 result
  const [savedAlt, setSavedAlt] = useState<{ zaehlerstand: number; datum: string } | null>(null);
  const [savedNeu, setSavedNeu] = useState<{ zaehlerstand: number; datum: string } | null>(null);

  const fetchReadings = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await LivingAppsService.getZaehlerstandErfassen();
      setReadings(data);
      if (data.length > 0) {
        const sorted = [...data].sort((a, b) => {
          const da = a.fields.ablesedatum ?? '';
          const db = b.fields.ablesedatum ?? '';
          return da < db ? 1 : da > db ? -1 : 0;
        });
        setLastReading(sorted[0]);
      }
    } catch (e) {
      setError(e instanceof Error ? e : new Error('Fehler beim Laden der Ablesungen'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReadings();
  }, []);

  const altZaehlerstandNum = parseFloat(altZaehlerstand);
  const neuZaehlerstandNum = parseFloat(neuZaehlerstand);
  const lastStand = lastReading?.fields.zaehlerstand;

  const verbrauchAlt =
    !isNaN(altZaehlerstandNum) && lastStand != null
      ? altZaehlerstandNum - lastStand
      : null;

  const step1Valid = tauschDatum.length > 0 && !isNaN(altZaehlerstandNum) && altZaehlerstand.trim() !== '';
  const step2Valid = !isNaN(neuZaehlerstandNum) && neuZaehlerstand.trim() !== '';

  const handleSave = async () => {
    if (!step1Valid || !step2Valid) return;
    setSaving(true);
    try {
      await LivingAppsService.createZaehlerstandErfassenEntry({
        ablesedatum: tauschDatum,
        zaehlerstand: altZaehlerstandNum,
        kategorie: 'zaehlertausch',
        bemerkung: altBemerkung.trim() !== '' ? altBemerkung.trim() : 'Endstand alter Zähler',
      });
      await LivingAppsService.createZaehlerstandErfassenEntry({
        ablesedatum: tauschDatum,
        zaehlerstand: neuZaehlerstandNum,
        kategorie: 'zaehlertausch',
        bemerkung: neuBemerkung.trim() !== '' ? neuBemerkung.trim() : 'Anfangsstand neuer Zähler',
      });
      setSavedAlt({ zaehlerstand: altZaehlerstandNum, datum: tauschDatum });
      setSavedNeu({ zaehlerstand: neuZaehlerstandNum, datum: tauschDatum });
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e : new Error('Fehler beim Speichern'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setTauschDatum(new Date().toISOString().split('T')[0]);
    setAltZaehlerstand('');
    setAltBemerkung('');
    setNeuZaehlerstand('');
    setNeuBemerkung('');
    setSavedAlt(null);
    setSavedNeu(null);
    setError(null);
    fetchReadings();
  };

  return (
    <IntentWizardShell
      title="Zählertausch erfassen"
      subtitle="Endstand des alten und Anfangsstand des neuen Zählers in einem Schritt erfassen"
      steps={WIZARD_STEPS}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchReadings}
    >
      {/* ── STEP 1: Alter Zähler ── */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Explanation */}
          <div className="rounded-2xl border border-l-4 border-primary bg-card p-4 flex gap-3">
            <IconInfoCircle size={20} className="text-primary shrink-0 mt-0.5" stroke={2} />
            <p className="text-sm text-muted-foreground leading-relaxed">
              Beim Zählertausch werden zwei Ablesungen erfasst: der{' '}
              <span className="font-medium text-foreground">Endstand des alten Zählers</span> und der{' '}
              <span className="font-medium text-foreground">Anfangsstand des neuen Zählers</span>.
              Beide Einträge werden mit dem gleichen Tauchdatum gespeichert.
            </p>
          </div>

          {/* Last reading reference */}
          {lastReading && (
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Letzte erfasste Ablesung (Referenz)
              </p>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <IconGauge size={18} className="text-primary" stroke={2} />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {lastReading.fields.zaehlerstand != null
                      ? `${lastReading.fields.zaehlerstand.toLocaleString('de-DE')} m³`
                      : '—'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(lastReading.fields.ablesedatum)} &middot;{' '}
                    {lastReading.fields.kategorie?.label ?? '—'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {readings.length === 0 && !loading && (
            <div className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
              Noch keine Ablesungen vorhanden — dies wird der erste Eintrag.
            </div>
          )}

          {/* Form */}
          <div className="rounded-2xl border bg-card p-5 space-y-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <IconGauge size={18} stroke={2} className="text-primary" />
              Ausbau alter Zähler
            </h2>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground" htmlFor="tauschDatum">
                Tauchdatum
              </label>
              <Input
                id="tauschDatum"
                type="date"
                value={tauschDatum}
                onChange={(e) => setTauschDatum(e.target.value)}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground" htmlFor="altZaehlerstand">
                Endstand alter Zähler (m³)
              </label>
              <Input
                id="altZaehlerstand"
                type="number"
                step="0.001"
                min="0"
                placeholder="z.B. 12345.678"
                value={altZaehlerstand}
                onChange={(e) => setAltZaehlerstand(e.target.value)}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground" htmlFor="altBemerkung">
                Bemerkung alter Zähler (optional)
              </label>
              <textarea
                id="altBemerkung"
                rows={2}
                placeholder="Optionale Bemerkung zum alten Zähler"
                value={altBemerkung}
                onChange={(e) => setAltBemerkung(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
              />
            </div>

            {/* Live consumption calculation */}
            {!isNaN(altZaehlerstandNum) && altZaehlerstand.trim() !== '' && lastStand != null && (
              <div
                className={`rounded-xl border p-3 flex items-center gap-2 text-sm ${
                  verbrauchAlt !== null && verbrauchAlt < 0
                    ? 'border-destructive/40 bg-destructive/5 text-destructive'
                    : 'border-primary/30 bg-primary/5 text-primary'
                }`}
              >
                {verbrauchAlt !== null && verbrauchAlt < 0 ? (
                  <IconAlertTriangle size={16} stroke={2} className="shrink-0" />
                ) : (
                  <IconCheck size={16} stroke={2} className="shrink-0" />
                )}
                <span>
                  Verbrauch seit letzter Ablesung:{' '}
                  <strong>
                    {verbrauchAlt !== null
                      ? `${verbrauchAlt.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m³`
                      : '—'}
                  </strong>
                  {verbrauchAlt !== null && verbrauchAlt < 0 && (
                    <span className="ml-2 font-normal">(Endstand liegt unter letzter Ablesung)</span>
                  )}
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => setStep(2)}
              disabled={!step1Valid}
              className="gap-2"
            >
              Weiter: Neuer Zähler
              <IconArrowRight size={16} stroke={2} />
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 2: Neuer Zähler ── */}
      {step === 2 && (
        <div className="space-y-5">
          {/* Summary of step 1 */}
          <div className="rounded-2xl border bg-card p-4 space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Erfasst: Alter Zähler
            </p>
            <div className="flex flex-wrap gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Tauchdatum</p>
                <p className="font-semibold text-foreground">{formatDate(tauschDatum)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Endstand</p>
                <p className="font-semibold text-foreground">
                  {altZaehlerstandNum.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m³
                </p>
              </div>
              {altBemerkung.trim() !== '' && (
                <div>
                  <p className="text-xs text-muted-foreground">Bemerkung</p>
                  <p className="text-sm text-foreground">{altBemerkung}</p>
                </div>
              )}
            </div>
          </div>

          {/* Form */}
          <div className="rounded-2xl border bg-card p-5 space-y-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <IconGauge size={18} stroke={2} className="text-primary" />
              Inbetriebnahme neuer Zähler
            </h2>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground" htmlFor="neuZaehlerstand">
                Anfangsstand neuer Zähler (m³)
              </label>
              <Input
                id="neuZaehlerstand"
                type="number"
                step="0.001"
                min="0"
                placeholder="z.B. 0.000"
                value={neuZaehlerstand}
                onChange={(e) => setNeuZaehlerstand(e.target.value)}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-foreground" htmlFor="neuBemerkung">
                Bemerkung neuer Zähler (optional)
              </label>
              <textarea
                id="neuBemerkung"
                rows={2}
                placeholder="Optionale Bemerkung zum neuen Zähler"
                value={neuBemerkung}
                onChange={(e) => setNeuBemerkung(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
              />
            </div>
          </div>

          <div className="flex justify-between gap-3">
            <Button variant="outline" onClick={() => setStep(1)} className="gap-2">
              Zurück
            </Button>
            <Button
              onClick={handleSave}
              disabled={!step2Valid || saving}
              className="gap-2"
            >
              {saving ? (
                <>
                  <IconRefresh size={16} stroke={2} className="animate-spin" />
                  Speichern...
                </>
              ) : (
                <>
                  <IconCheck size={16} stroke={2} />
                  Speichern &amp; Abschließen
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Abschluss ── */}
      {step === 3 && savedAlt && savedNeu && (
        <div className="space-y-5">
          {/* Success banner */}
          <div className="rounded-2xl border border-l-4 border-primary bg-primary/5 p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shrink-0">
              <IconCheck size={18} stroke={2.5} className="text-primary-foreground" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Zählertausch erfolgreich erfasst!</p>
              <p className="text-sm text-muted-foreground">
                Beide Ablesungen wurden am {formatDate(savedAlt.datum)} gespeichert.
              </p>
            </div>
          </div>

          {/* Side-by-side summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border bg-card p-5 space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Alter Zähler
              </p>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <IconGauge size={18} className="text-muted-foreground" stroke={2} />
                </div>
                <div>
                  <p className="font-bold text-xl text-foreground">
                    {savedAlt.zaehlerstand.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m³
                  </p>
                  <p className="text-xs text-muted-foreground">Endstand</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Datum</p>
                <p className="text-sm font-medium text-foreground">{formatDate(savedAlt.datum)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Kategorie</p>
                <p className="text-sm font-medium text-foreground">Zählertausch</p>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-5 space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Neuer Zähler
              </p>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <IconGauge size={18} className="text-primary" stroke={2} />
                </div>
                <div>
                  <p className="font-bold text-xl text-foreground">
                    {savedNeu.zaehlerstand.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m³
                  </p>
                  <p className="text-xs text-muted-foreground">Anfangsstand</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Datum</p>
                <p className="text-sm font-medium text-foreground">{formatDate(savedNeu.datum)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Kategorie</p>
                <p className="text-sm font-medium text-foreground">Zählertausch</p>
              </div>
            </div>
          </div>

          {/* Total consumption on old meter */}
          {lastStand != null && (
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Gesamtverbrauch auf altem Zähler
              </p>
              <p className="text-2xl font-bold text-foreground">
                {(savedAlt.zaehlerstand - lastStand).toLocaleString('de-DE', {
                  maximumFractionDigits: 3,
                })}{' '}
                <span className="text-base font-normal text-muted-foreground">m³</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Seit letzter Ablesung ({lastStand.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m³
                am {formatDate(lastReading?.fields.ablesedatum)})
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <a href="#/" className="flex-1">
              <Button variant="outline" className="w-full gap-2">
                <IconHome size={16} stroke={2} />
                Zur Übersicht
              </Button>
            </a>
            <Button onClick={handleReset} className="flex-1 gap-2">
              <IconRefresh size={16} stroke={2} />
              Neuen Tausch erfassen
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
