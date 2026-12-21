import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ForWhom } from '@/features/profiles/ForWhom';
import { localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { QUESTION_LENGTH, type Question } from '@/shared/lib/visits';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

interface Props { question: Question; /** writing the answer also marks the question as answered */ answering: boolean; onSaved: (message: string) => void; onCancel: () => void }

/** Edits a question, or writes down what the doctor said. */
export function QuestionForm({ question, answering, onSaved, onCancel }: Props) {
  const { changeProfile } = useStore();
  const { t } = useI18n(), V = t.visits;
  const [bad, setBad] = useState(false);
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = field(new FormData(e.currentTarget), 'body').trim();
    if (!body) { setBad(true); document.getElementById('quBody')?.focus(); return; }
    const patch = answering ? { answer: body, doneAt: question.doneAt ?? localISO(new Date()) } : { text: body };
    changeProfile((p) => ({ ...p, questions: p.questions?.map((q) => (q.id === question.id ? { ...q, ...patch } : q)) }));
    onSaved(answering ? V.answerSaved : V.questionSaved);
  }
  return (
    <form className="entry" onSubmit={submit} noValidate aria-labelledby="sheetTitle">
      <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{answering ? V.answer : V.editQuestion}</h2><ForWhom /></div>
      {answering && <p><strong>{question.text}</strong></p>}
      <div className="field">
        <label htmlFor="quBody">{answering ? V.answerTitle : V.ask}</label>
        <textarea id="quBody" name="body" rows={5} maxLength={QUESTION_LENGTH} defaultValue={answering ? question.answer : question.text} aria-invalid={bad || undefined} aria-describedby={bad ? 'quErr' : undefined} />
        {bad && <p className="field__error" id="quErr">{answering ? V.errAnswer : V.errQuestion}</p>}
      </div>
      {answering && !question.doneAt && <p className="help">{V.answerHint}</p>}
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{answering ? V.saveAnswer : V.saveQuestion}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.measure.cancel}</button>
      </div>
    </form>
  );
}
