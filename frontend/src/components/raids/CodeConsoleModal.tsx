import React, { useEffect, useState } from 'react';
import { Code2, Loader2, Play, RotateCcw, Send, Sparkles, Terminal, X } from 'lucide-react';
import { api } from '../../api';
import { useVillageStore } from '../../store/useVillageStore';
import type { UserProfile } from '../../types';
import { playBase64Audio } from '../../utils/audio';

interface CodeConsoleModalProps {
  username: string;
  selectedLanguage: string;
  fallbackChapterId: number;
  onUserSync: (user: UserProfile) => void;
}

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (msg: string) => void }) => void;
  setStderr: (opts: { batched: (msg: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideInstance>;
    __adhyayPyodide?: PyodideInstance;
  }
}

type RuntimeLang = 'python' | 'javascript';

const DEFAULT_SNIPPETS: Record<RuntimeLang, string> = {
  python: `# Adhyay Live Python 3 Console (Pyodide WASM)
def solve_reference_test():
    xp = 100
    backup = xp
    xp = 150
    return f"xp={xp}, backup={backup} (objects immutable!)"

print(solve_reference_test())
`,
  javascript: `// Adhyay Live JavaScript Console
function compoundMastery(days) {
  const ratio = Math.pow(1.01, days);
  return \`1% daily over \${days} days = \${ratio.toFixed(2)}x growth!\`;
}

console.log(compoundMastery(365));
`,
};

async function ensurePyodideLoaded(): Promise<PyodideInstance> {
  if (window.__adhyayPyodide) return window.__adhyayPyodide;

  if (!window.loadPyodide) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-pyodide="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Pyodide runtime.')), {
          once: true,
        });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
      script.async = true;
      script.dataset.pyodide = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to fetch Python WASM runtime from CDN.'));
      document.head.appendChild(script);
    });
  }

  if (!window.loadPyodide) {
    throw new Error('Python WebAssembly loader unavailable.');
  }
  const py = await window.loadPyodide({
    indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
  });
  window.__adhyayPyodide = py;
  return py;
}

export const CodeConsoleModal: React.FC<CodeConsoleModalProps> = ({
  username,
  selectedLanguage,
  fallbackChapterId,
  onUserSync,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const closeModal = useVillageStore((s) => s.closeModal);
  const awardLoot = useVillageStore((s) => s.awardLoot);

  const building = buildings.find((b) => b.id === selectedId);

  const [runtime, setRuntime] = useState<RuntimeLang>('python');
  const [code, setCode] = useState<string>(DEFAULT_SNIPPETS.python);
  const [stdout, setStdout] = useState<string>('Ready. Click "Run Code" to execute.');
  const [stderr, setStderr] = useState<string>('');
  const [execTimeMs, setExecTimeMs] = useState<number | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [grading, setGrading] = useState<boolean>(false);
  const [sarvamFeedback, setSarvamFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal !== 'CODE_CONSOLE') return;
    setStderr('');
    setSarvamFeedback(null);
    setExecTimeMs(null);
    if (building?.codeSnippet) {
      setRuntime('python');
      setCode(building.codeSnippet);
      setStdout(`Loaded snippet from "${building.name}". Click Run Code to test!`);
    } else {
      setCode(DEFAULT_SNIPPETS[runtime]);
      setStdout('Ready. Click "Run Code" to execute.');
    }
  }, [activeModal, building?.codeSnippet, building?.name, runtime]);

  if (activeModal !== 'CODE_CONSOLE') return null;

  const chapterId = building?.backendChapterId || fallbackChapterId;

  const handleSwitchRuntime = (nextLang: RuntimeLang) => {
    setRuntime(nextLang);
    setCode(DEFAULT_SNIPPETS[nextLang]);
    setStdout('Ready.');
    setStderr('');
    setSarvamFeedback(null);
  };

  const handleRunCode = async () => {
    setRunning(true);
    setStderr('');
    setStdout('');
    const t0 = performance.now();

    try {
      if (runtime === 'javascript') {
        const logs: string[] = [];
        const customConsole = {
          log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
          warn: (...args: unknown[]) => logs.push(`[warn] ${args.map((a) => String(a)).join(' ')}`),
          error: (...args: unknown[]) => logs.push(`[error] ${args.map((a) => String(a)).join(' ')}`),
        };
        const fn = new Function('console', `"use strict";\n${code}`) as (c: typeof customConsole) => unknown;
        const ret = fn(customConsole);
        if (ret !== undefined) logs.push(`=> ${String(ret)}`);
        setStdout(logs.join('\n') || '(Executed cleanly with no stdout output)');
      } else {
        setStdout('Loading Python 3 WebAssembly runtime (first run takes ~2s)...');
        const py = await ensurePyodideLoaded();
        const pyLogs: string[] = [];
        const pyErrs: string[] = [];
        py.setStdout({ batched: (msg) => pyLogs.push(msg) });
        py.setStderr({ batched: (msg) => pyErrs.push(msg) });
        const result = await py.runPythonAsync(code);
        if (result !== undefined && result !== null) {
          pyLogs.push(String(result));
        }
        setStdout(pyLogs.join('\n') || '(Python executed cleanly with no print output)');
        if (pyErrs.length > 0) setStderr(pyErrs.join('\n'));
      }
      setExecTimeMs(Math.round(performance.now() - t0));
    } catch (err: unknown) {
      setStderr(err instanceof Error ? err.message : String(err));
      setExecTimeMs(Math.round(performance.now() - t0));
    } finally {
      setRunning(false);
    }
  };

  const handleGradeWithSarvam = async () => {
    setGrading(true);
    setStderr('');
    try {
      const prompt = building?.promptQuestion || 'Explain what this code does, its time complexity, and output.';
      const submission =
        `Code (${runtime}):\n${code}\n\nConsole Output:\n${stdout}${stderr ? `\nErrors:\n${stderr}` : ''}`;
      const res = await api.bossAttackText(
        chapterId,
        username,
        submission,
        selectedLanguage,
        prompt,
        ['Valid logic and clean syntax', 'Correct runtime output', 'Explains core book concept'],
      );
      onUserSync(res.user);
      if (res.verdict === 'Mastered' || res.verdict === 'Partial') {
        awardLoot(50, 25, res.verdict === 'Mastered' ? 1 : 0);
      }
      setSarvamFeedback(`Sarvam Prism Verdict: ${res.verdict} (${Math.round(res.confidence * 100)}%) — ${res.feedback_text}`);
      if (res.audio_base64) {
        playBase64Audio(res.audio_base64, res.audio_mime_type);
      }
    } catch (err: unknown) {
      setStderr(err instanceof Error ? err.message : 'Sarvam AI code evaluation failed.');
    } finally {
      setGrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl border-[4px] border-black bg-slate-900 p-5 sm:p-6 text-white shadow-[0_12px_0_#000000] space-y-4 my-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-700 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-black bg-emerald-500 text-black shadow-[0_3px_0_#000000]">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white leading-tight">
                LIVE CODE LAB &amp; CONSOLE {building ? `· ${building.bookTitle}` : ''}
              </h2>
              <p className="text-xs font-bold text-emerald-300">
                Run real Python 3 (Pyodide) or JavaScript &amp; verify with Sarvam Prism AI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border-2 border-black bg-slate-950 p-1">
              {(['python', 'javascript'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleSwitchRuntime(lang)}
                  className={`rounded-lg px-3 py-1 text-xs font-black uppercase transition ${
                    runtime === lang ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lang === 'python' ? 'Python 3' : 'JavaScript'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border-2 border-black bg-red-600 p-2 text-white shadow-[0_3px_0_#000000]"
              aria-label="Close Code Console"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Prompt Reference */}
        {building && (
          <div className="rounded-2xl border-2 border-black bg-slate-800 px-4 py-2.5 text-xs font-bold text-amber-200 flex items-center gap-2">
            <Code2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Lab Goal: {building.promptQuestion}</span>
          </div>
        )}

        {/* Split Editor + Output Console */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-400">
              <span>Editor ({runtime})</span>
              <button
                type="button"
                onClick={() => setCode(building?.codeSnippet || DEFAULT_SNIPPETS[runtime])}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={12}
              spellCheck={false}
              className="w-full flex-1 rounded-2xl border-2 border-black bg-slate-950 p-3.5 font-mono text-xs text-emerald-300 leading-relaxed focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="flex flex-col space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-400">
              <span>Terminal Output</span>
              {execTimeMs !== null && (
                <span className="text-emerald-400">Executed in {execTimeMs} ms</span>
              )}
            </div>
            <div className="flex-1 min-h-[240px] rounded-2xl border-2 border-black bg-black p-3.5 font-mono text-xs overflow-auto space-y-2">
              {stdout && <pre className="whitespace-pre-wrap text-slate-100">{stdout}</pre>}
              {stderr && <pre className="whitespace-pre-wrap text-red-400 font-bold">{stderr}</pre>}
              {sarvamFeedback && (
                <div className="mt-3 rounded-xl border border-amber-400 bg-amber-950/70 p-2.5 text-amber-200 font-sans font-bold">
                  <div className="flex items-center gap-1 text-amber-300 mb-1">
                    <Sparkles className="h-3.5 w-3.5" /> Sarvam AI Review
                  </div>
                  {sarvamFeedback}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Run + Sarvam Grade Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunCode()}
            className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-black bg-gradient-to-b from-emerald-400 to-green-600 px-6 py-3 text-sm font-black text-black shadow-[0_5px_0_#000000] hover:brightness-110 disabled:opacity-60"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-black" />}
            {running ? 'Running...' : 'Run Code'}
          </button>

          <button
            type="button"
            disabled={grading || running}
            onClick={() => void handleGradeWithSarvam()}
            className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-black bg-gradient-to-b from-amber-300 to-orange-500 px-5 py-3 text-sm font-black text-black shadow-[0_5px_0_#000000] hover:brightness-110 disabled:opacity-60"
          >
            {grading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Grade Output with Sarvam AI (+XP)
          </button>
        </div>
      </div>
    </div>
  );
};
