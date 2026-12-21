import { useState, type SubmitEvent } from 'react';
import { SheetDialog } from '@/app/SheetDialog';
import { sheetItem } from '@/app/sheet';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { localISO } from '@/shared/lib/clinical';
import { focusSoon } from '@/shared/lib/focus';
import { uid } from '@/shared/lib/readings';
import { MAX_QUESTIONS, QUESTION_LENGTH, cleanQuestions, openQuestions, type Question } from '@/shared/lib/visits';
import { useI18n } from '@/shared/i18n';
import { Fold } from '@/shared/ui/Fold';
import { QuestionForm } from './QuestionForm';

/** What was typed and not added yet, per person: changing page or person, or reloading, does not lose it. */
const draftKey = (profileId: string) => `cuidado:question:${profileId}`;
const readDraft = (profileId: string) => { try { return sessionStorage.getItem(draftKey(profileId)) ?? ''; } catch { return ''; } };
function writeDraft(profileId: string, text: string) { try { if (text) sessionStorage.setItem(draftKey(profileId), text); else sessionStorage.removeItem(draftKey(profileId)); } catch { /* a convenience only */ } }

/** What to ask at the appointment, in the order it was thought of; each one gets its answer there. */
export function Questions() {
  const { profile, changeProfile, say } = useStore();
  const { t, f } = useI18n(), V = t.visits;
  const { sheet, open } = useSheet();
  const [text, setText] = useState(() => readDraft(profile.id));
  const type = (x: string) => { setText(x); writeDraft(profile.id, x); };
  const all = profile.questions ?? [], pending = openQuestions(all), answered = all.filter((q) => q.doneAt).reverse(), full = all.length >= MAX_QUESTIONS;
  const editing = all.find((q) => q.id === sheetItem(sheet, 'pergunta')), answering = all.find((q) => q.id === sheetItem(sheet, 'resposta')), target = editing ?? answering;

  function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (text.trim() && !full) {
      changeProfile((p) => ({ ...p, questions: cleanQuestions([...(p.questions ?? []), { id: uid(), text, createdAt: localISO(new Date()), answer: '' }]) }));
      type('');
    }
    document.getElementById('quNew')?.focus();
  }
  const remove = (q: Question) => {
    if (!confirm(V.confirmDelQuestion)) return;
    changeProfile((p) => ({ ...p, questions: p.questions?.filter((x) => x.id !== q.id) }));
    focusSoon('quTitle');
  };
  const reopen = (q: Question) => {
    changeProfile((p) => ({ ...p, questions: p.questions?.map((x) => { const { doneAt: _done, ...rest } = x; return x.id === q.id ? rest : x; }) }));
    focusSoon('quTitle');
  };

  return (
    <section className="care" aria-labelledby="quTitle">
      <h2 id="quTitle" tabIndex={-1}>{V.questions}</h2>
      <p className="help">{V.questionsHint}</p>
      <form className="ask" data-hold={!!text.trim() || undefined} onSubmit={add} noValidate>
        <div className="field"><label htmlFor="quNew">{V.ask}</label><input type="text" id="quNew" maxLength={QUESTION_LENGTH} autoComplete="off" enterKeyHint="done" value={text} onChange={(e) => type(e.target.value)} /></div>
        <button className="btn btn--primary" type="submit" disabled={full}>{V.addQuestion}</button>
      </form>
      {full && <p className="help">{V.full}</p>}
      <div aria-live="polite">
        {pending.length ? (
          <ol className="care__list care__list--numbered">
            {pending.map((q) => (
              <li key={q.id}>
                <p className="care__text">{q.text}</p>
                <div className="actions">
                  <button className="btn" type="button" aria-haspopup="dialog" onClick={() => open(`resposta=${q.id}`)}>{V.answer}</button>
                  <span className="links">
                    <button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open(`pergunta=${q.id}`)}>{V.edit}</button>
                    <button className="btn btn--text" type="button" onClick={() => remove(q)}>{V.delQuestion}</button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : <p className="help">{V.noQuestions}</p>}
      </div>
      {answered.length > 0 && (
        <Fold id="answered" label={V.answered(answered.length)}>
          <ul className="care__list">
            {answered.map((q) => (
              <li key={q.id}>
                <p className="care__text">{q.text}</p>
                <p>{q.answer || V.noAnswer}</p>
                <p className="help">{f.date(q.doneAt!)}</p>
                <div className="links">
                  <button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open(`resposta=${q.id}`)}>{V.edit}</button>
                  <button className="btn btn--text" type="button" onClick={() => reopen(q)}>{V.reopen}</button>
                  <button className="btn btn--text" type="button" onClick={() => remove(q)}>{V.delQuestion}</button>
                </div>
              </li>
            ))}
          </ul>
        </Fold>
      )}
      <SheetDialog open={!!target} labelledBy="sheetTitle" returnTo="quTitle">
        {(close) => <QuestionForm question={target!} answering={!editing} onSaved={(m) => { say({ text: m }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
    </section>
  );
}
