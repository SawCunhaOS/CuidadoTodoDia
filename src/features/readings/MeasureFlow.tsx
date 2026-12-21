import { useState } from 'react';
import { useStore } from '@/app/store';
import { ForWhom } from '@/features/profiles/ForWhom';
import { useI18n } from '@/shared/i18n';
import type { Reading } from '@/shared/lib/readings';
import { ReadingForm, type MeasureCount } from './ReadingForm';

interface Prefs { skipGuide: boolean; count: MeasureCount }
interface Props { onSave: (r: Reading) => void; onCancel: () => void }

/* device preference, not profile data: kept apart from the readings */
const KEY = 'cuidado:measure';
function loadPrefs(): Prefs {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(KEY) || '{}');
    const o = typeof p === 'object' && p ? (p as Record<string, unknown>) : {};
    return { skipGuide: o.skipGuide === true, count: o.count === 1 ? 1 : 3 };
  } catch { return { skipGuide: false, count: 3 }; }
}
function savePrefs(p: Prefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* preference only */ } }

/**
 * Blood pressure: how to measure (SBC 2025, Fig. 3.1), then the readings. The guide is skipped once the person
 * asks to; the count (1 or 3) is picked on the form itself and remembered.
 */
export function MeasureFlow({ onSave, onCancel }: Props) {
  const { profile } = useStore();
  const { t } = useI18n(), M = t.measure;
  const [prefs, setPrefs] = useState(loadPrefs);
  const [guide, setGuide] = useState(!prefs.skipGuide);
  const update = (p: Partial<Prefs>) => { const next = { ...prefs, ...p }; setPrefs(next); savePrefs(next); };
  const go = (fn: () => void) => { fn(); requestAnimationFrame(() => document.getElementById('formTitle')?.focus()); };

  if (!guide) {
    return <ReadingForm count={prefs.count} onCount={(count) => update({ count })} onGuide={() => go(() => setGuide(true))} onSave={onSave} onCancel={onCancel} />;
  }
  return (
    <div className="entry">
      <div className="entry__head">
        <h2 id="formTitle" tabIndex={-1}>{M.guideTitle}</h2>
        <ForWhom />
      </div>
      <ul className="checklist">
        {M.guide.map((g) => <li key={g}>{g}</li>)}
        {!profile.records.length && <li><strong>{M.bothArms}</strong></li>}
      </ul>
      <p className="help">{M.source}</p>
      <label className="check" data-autosave>
        <input type="checkbox" checked={prefs.skipGuide} onChange={(e) => update({ skipGuide: e.target.checked })} />
        {M.skipGuide}
      </label>
      <div className="form-actions">
        <button className="btn btn--primary" type="button" onClick={() => go(() => setGuide(false))}>{M.next}</button>
        <button className="btn" type="button" onClick={onCancel}>{M.cancel}</button>
      </div>
    </div>
  );
}
