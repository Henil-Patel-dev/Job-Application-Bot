import { useState } from "react";
import { updateMyProfile } from "../services/userService";

/** The user's reusable answers to application questions (visa, work authorization, ...). */
export default function SavedAnswers({ answers, onChange }) {
  const [draft, setDraft] = useState({ question: "", answer: "" });
  const [error, setError] = useState("");

  const save = async (next) => {
    try {
      setError("");
      const user = await updateMyProfile({ autoApply: { answers: next } });
      onChange(user?.autoApply?.answers ?? next);
      return true;
    } catch (err) {
      setError("Could not save: " + err.message);
      return false;
    }
  };

  const add = async () => {
    if (!draft.question.trim() || !draft.answer.trim()) return;
    if (await save([...answers, draft])) setDraft({ question: "", answer: "" });
  };

  return (
    <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-slate-900">Saved answers</h2>
      <p className="text-sm text-slate-500 mt-1">
        Used only when a form asks the same question, word for word. Copy the wording from a paused application.
      </p>
      <ul className="mt-4 divide-y divide-slate-100">
        {answers.map((a, i) => (
          <li key={a.question} className="py-2 flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-700">{a.question}<span className="block font-medium text-slate-900">{a.answer}</span></span>
            <button type="button" onClick={() => save(answers.filter((_, j) => j !== i))} className="text-rose-600 text-xs">
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid sm:grid-cols-[2fr_1fr_auto] gap-2">
        <input aria-label="Question" placeholder="Question, exactly as the form asks it" value={draft.question}
          onChange={(e) => setDraft({ ...draft, question: e.target.value })}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input aria-label="Answer" placeholder="Your answer" value={draft.answer}
          onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <button type="button" onClick={add} className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg">Add</button>
      </div>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </div>
  );
}
