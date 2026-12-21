import { useEffect, useState } from 'react';
import { useStore } from '@/app/store';
import type { Category, Check } from '@/shared/lib/integrity';
import type { Profile } from '@/shared/lib/readings';
import { verifyProfile } from '@/shared/lib/signing';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';
import { Icon } from '@/shared/ui/Icon';
import { focusSoon } from '@/shared/lib/focus';

export type Checks = Map<string, Check> | null;

/**
 * Re-checks the profile's chains after every change; null while running and in a shared (read-only) copy.
 * ponytail: re-hashes everything each time (~0.5 s for 10 years, async); cache per entry if it ever shows.
 */
export function useIntegrity(): Checks {
  const { profile, readOnly } = useStore();
  const [res, setRes] = useState<{ p: Profile; m: Map<string, Check> } | null>(null);
  useEffect(() => {
    if (readOnly) return;
    let live = true;
    void verifyProfile(profile).then((m) => { if (live) setRes({ p: profile, m }); });
    return () => { live = false; };
  }, [profile, readOnly]);
  return res?.p === profile ? res.m : null;
}

export function IntegrityBadge({ checks, category, id, hash }: { checks: Checks; category: Category; id: string; hash?: string }) {
  const { t } = useI18n();
  const c = checks?.get(`${category}:${id}`);
  if (!c || !hash) return null;
  return <Badge sev={c === 'valid' ? 0 : 3} nowrap>{c === 'valid' ? <>{t.integrity.valid} <span className="mono">#{hash.slice(0, 6)}</span></> : t.integrity.mismatch}</Badge>;
}

/** Asks why (spec §6.3) and annuls; cancelling the prompt does nothing. */
export function useAnnul() {
  const { annul } = useStore();
  const { t } = useI18n();
  return (category: Category, id: string) => {
    const reason = prompt(t.integrity.annulPrompt);
    if (reason === null) return;
    annul(category, id, reason);
    focusSoon('entriesTitle'); // the row leaves with its button
  };
}

/** Summary of the check, its limits, and the annulled entries, kept for the record. */
export function IntegritySection({ checks }: { checks: Checks }) {
  const { profile, readOnly } = useStore();
  const { t, f } = useI18n(), I = t.integrity;
  if (readOnly || !checks?.size) return null;
  const bad = [...checks.values()].filter((v) => v === 'mismatch').length;
  const annulled = profile.annulled ?? [];
  return (
    <section className="integrity" aria-labelledby="intTitle">
      <h2 id="intTitle" className="integrity__title">{I.summary(checks.size - bad, bad)}</h2>
      <p className="help">{I.note}</p>
      {annulled.length > 0 && (
        <details>
          <summary>{I.annulledTitle(annulled.length)}<Icon name="down" /></summary>
          <ul className="annulled">
            {[...annulled].reverse().map((a) => {
              const r = a.record as unknown as Record<string, unknown>;
              const what = a.category === 'bp' ? `${String(r.sys)}/${String(r.dia)} mmHg`
                : a.category === 'glucose' ? `${String(r.value)} mg/dL`
                : a.category === 'anthro' ? `${f.number(Number(r.weightKg))} kg` : String(r.medName);
              const when = String(r.dt ?? r.at);
              return (
                <li key={`${a.category}:${a.record.id}`}>
                  <s>{I.kinds[a.category]} · {f.dateTime(when)} · {what}</s>{' '}
                  <IntegrityBadge checks={checks} category={a.category} id={a.record.id} hash={a.record.hash} />
                  <br /><span className="small muted">{I.annulledAt(f.dateTime(a.at), a.reason)}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
