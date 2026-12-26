import React, { useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import type { TaskGate } from '../types';

interface TaskGateModalProps {
  chapterTitle: string;
  taskGate: TaskGate;
  translations: Record<string, string>;
  onSolved: () => void;
  onClose: () => void;
}

export const TaskGateModal: React.FC<TaskGateModalProps> = ({
  chapterTitle,
  taskGate,
  translations,
  onSolved,
  onClose,
}) => {
  const t = (text: string) => translations[text] || text;
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);

  const handleCheck = () => {
    if (selected === null) return;
    if (selected === taskGate.correct_index) {
      setSolved(true);
      setWrongMsg(null);
      setTimeout(() => onSolved(), 900);
    } else {
      setWrongMsg('Not quite! Review the Knowledge Shards on this island and try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border-2 border-black bg-white p-6 shadow-[8px_8px_0px_0px_#000000]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold text-blue-800">
              <KeyRound className="h-3 w-3" /> Chapter Task Gate · {t(chapterTitle)}
            </span>
            <h2 className="mt-2 text-lg font-black text-black leading-snug">{t(taskGate.scenario)}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 p-1.5 text-zinc-600 hover:border-black hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 mb-4">
          {taskGate.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={solved}
              onClick={() => {
                setSelected(idx);
                setWrongMsg(null);
              }}
              className={`w-full text-left rounded-xl border-2 px-4 py-3 text-sm font-bold transition ${
                selected === idx
                  ? 'border-black bg-black text-white'
                  : 'border-zinc-300 bg-zinc-50 text-black hover:border-black'
              }`}
            >
              {t(opt)}
            </button>
          ))}
        </div>

        {wrongMsg && <p className="mb-3 text-xs font-bold text-red-700">{wrongMsg}</p>}

        {solved && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-green-600 bg-green-50 p-3 text-xs font-semibold text-green-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600 mt-0.5" />
            <div>
              <p className="font-extrabold">Boss Shield Lowered!</p>
              <p>{t(taskGate.explanation)}</p>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-bold text-zinc-700 hover:border-black"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selected === null || solved}
            onClick={handleCheck}
            className="rounded-xl border-2 border-black bg-orange-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-orange-700 disabled:opacity-40"
          >
            Lower Boss Shield
          </button>
        </div>
      </div>
    </div>
  );
};
