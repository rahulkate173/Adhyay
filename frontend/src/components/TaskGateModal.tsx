import React, { useState } from 'react';
import { CheckCircle2, Code2, Cpu, KeyRound, Sliders, Terminal, X } from 'lucide-react';
import type { DomainMode, TaskGate } from '../types';

interface TaskGateModalProps {
  chapterTitle: string;
  domainMode?: DomainMode;
  taskGate: TaskGate;
  translations: Record<string, string>;
  onSolved: () => void;
  onClose: () => void;
}

export const TaskGateModal: React.FC<TaskGateModalProps> = ({
  chapterTitle,
  domainMode = 'general_adventure',
  taskGate,
  translations,
  onSolved,
  onClose,
}) => {
  const t = (text: string) => translations[text] || text;
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [mlLr, setMlLr] = useState(0.05);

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

  const badgeMeta =
    domainMode === 'python_coding'
      ? { label: 'Python Coding Lab', icon: Code2, cls: 'border-blue-400 bg-blue-50 text-blue-900' }
      : domainMode === 'machine_learning'
      ? { label: 'ML Tensor & Loss Lab', icon: Sliders, cls: 'border-purple-400 bg-purple-50 text-purple-900' }
      : domainMode === 'ai_systems'
      ? { label: 'AI Architecture Gate', icon: Cpu, cls: 'border-emerald-400 bg-emerald-50 text-emerald-900' }
      : { label: 'Chapter Task Gate', icon: KeyRound, cls: 'border-orange-300 bg-orange-50 text-orange-900' };

  const BadgeIcon = badgeMeta.icon;
  const snippetLines = (taskGate.code_snippet || '').split('\n').filter((l) => l.length > 0);
  const simulatedLoss = Math.max(0.04, Math.abs(mlLr - 0.08) * 9.5 + 0.08).toFixed(3);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border-2 border-black bg-white p-6 shadow-[8px_8px_0px_0px_#000000]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${badgeMeta.cls}`}
            >
              <BadgeIcon className="h-3 w-3" /> {badgeMeta.label} · {t(chapterTitle)}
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

        {/* Python Coding Terminal */}
        {domainMode === 'python_coding' && snippetLines.length > 0 && (
          <div className="mb-4 rounded-xl border-2 border-black bg-zinc-950 text-zinc-100 overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3 py-1.5 text-[11px] font-bold text-zinc-400">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <Terminal className="h-3.5 w-3.5" /> chapter_challenge.py
              </span>
              <span>Python 3.12</span>
            </div>
            <pre className="p-3 text-xs font-mono leading-relaxed overflow-x-auto">
              {snippetLines.map((line, i) => (
                <div key={i} className="flex gap-3">
                  <span className="select-none text-zinc-600 w-4 text-right">{i + 1}</span>
                  <span className="text-sky-300">{line}</span>
                </div>
              ))}
            </pre>
          </div>
        )}

        {/* ML Hyperparameter Simulator */}
        {domainMode === 'machine_learning' && (
          <div className="mb-4 rounded-xl border-2 border-black bg-purple-50/70 p-3.5 space-y-2">
            {snippetLines.length > 0 && (
              <pre className="rounded-lg bg-white border border-purple-200 p-2 text-xs font-mono text-purple-950 overflow-x-auto">
                {taskGate.code_snippet}
              </pre>
            )}
            <div className="flex items-center justify-between text-xs font-bold text-purple-950">
              <span>Interactive LR Tuner: lr = {mlLr.toFixed(2)}</span>
              <span className="rounded-md bg-white border border-purple-300 px-2 py-0.5 font-mono">
                Loss: {simulatedLoss}
              </span>
            </div>
            <input
              type="range"
              min="0.01"
              max="0.25"
              step="0.01"
              value={mlLr}
              onChange={(e) => setMlLr(Number(e.target.value))}
              className="w-full accent-purple-600"
            />
          </div>
        )}

        {/* AI Systems Pipeline Trace */}
        {domainMode === 'ai_systems' && snippetLines.length > 0 && (
          <div className="mb-4 rounded-xl border-2 border-black bg-emerald-50/70 p-3">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 mb-1.5">
              AI System Flow
            </p>
            <div className="rounded-lg bg-white border border-emerald-300 px-3 py-2 text-xs font-mono font-bold text-emerald-950">
              {taskGate.code_snippet}
            </div>
          </div>
        )}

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
            {domainMode === 'python_coding' ? 'Run & Unlock Shield' : 'Lower Boss Shield'}
          </button>
        </div>
      </div>
    </div>
  );
};
