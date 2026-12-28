import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Code2,
  Coins,
  FlaskConical,
  Gem,
  Loader2,
  Mic,
  Scale,
  Send,
  Sparkles,
  Square,
  Star,
  Swords,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../../api';
import { useVillageStore } from '../../store/useVillageStore';
import type { BossAttackResponse, UserProfile } from '../../types';
import { getBestRecorderMimeType, playBase64Audio, stopCurrentAudio } from '../../utils/audio';

interface RaidModalProps {
  username: string;
  selectedLanguage: string;
  fallbackChapterId: number;
  onUserSync: (user: UserProfile) => void;
}

export const RaidModal: React.FC<RaidModalProps> = ({
  username,
  selectedLanguage,
  fallbackChapterId,
  onUserSync,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const raid = useVillageStore((s) => s.activeRaid);
  const closeModal = useVillageStore((s) => s.closeModal);
  const completeRaid = useVillageStore((s) => s.completeRaid);

  const [secondsLeft, setSecondsLeft] = useState(180);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [codeDraft, setCodeDraft] = useState('');
  const [textAnswer, setTextAnswer] = useState('');
  const [result, setResult] = useState<BossAttackResponse | null>(null);
  const [starsWon, setStarsWon] = useState<0 | 1 | 2 | 3>(0);
  const [lootWon, setLootWon] = useState<{ gold: number; elixir: number; gems: number }>({
    gold: 0,
    elixir: 0,
    gems: 0,
  });
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (activeModal !== 'RAID' || !raid) return;
    setSecondsLeft(raid.timeLimitSec);
    setCodeDraft(raid.codeSnippet || '');
    setTextAnswer('');
    setResult(null);
    setStarsWon(0);
    setError(null);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeModal, raid]);

  if (activeModal !== 'RAID' || !raid) return null;

  const chapterId = raid.backendChapterId || fallbackChapterId;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const computeStars = (res: BossAttackResponse): 0 | 1 | 2 | 3 => {
    if (res.verdict === 'Mastered' && res.confidence >= 0.8) return 3;
    if (res.verdict === 'Mastered') return 2;
    if (res.verdict === 'Partial') return 1;
    return 0;
  };

  const handleRaidOutcome = (res: BossAttackResponse) => {
    onUserSync(res.user);
    const stars = computeStars(res);
    const gold = stars === 3 ? 180 : stars === 2 ? 140 : stars === 1 ? 80 : 15;
    const elixir = stars === 3 ? 90 : stars === 2 ? 65 : stars === 1 ? 35 : 10;
    const gems = stars === 3 ? 5 : stars === 2 ? 2 : 0;

    setStarsWon(stars);
    setLootWon({ gold, elixir, gems });
    setResult(res);
    completeRaid(raid.id, stars, gold, elixir, gems);

    if (res.audio_base64) {
      playBase64Audio(res.audio_base64, res.audio_mime_type);
    }
  };

  const handleListenQuestion = async () => {
    setError(null);
    setNarrating(true);
    try {
      const res = await api.narrate(chapterId, raid.promptQuestion, selectedLanguage, true);
      playBase64Audio(res.audio_base64, res.mime_type);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to speak raid prompt.');
    } finally {
      setNarrating(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        setSubmitting(true);
        try {
          const res = await api.bossAttackVoice(
            chapterId,
            blob,
            username,
            selectedLanguage,
            raid.promptQuestion,
            raid.rubricCriteria,
          );
          handleRaidOutcome(res);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Sarvam voice raid evaluation failed.');
        } finally {
          setSubmitting(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission denied. Use the typed defense input below!');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const combined =
      raid.domain === 'SDE_CODING' && codeDraft.trim() && textAnswer.trim()
        ? `${textAnswer.trim()}\n\nCode Notes:\n${codeDraft.trim()}`
        : textAnswer.trim() || codeDraft.trim();
    if (!combined) return;

    setError(null);
    setSubmitting(true);
    try {
      const res = await api.bossAttackText(
        chapterId,
        username,
        combined,
        selectedLanguage,
        raid.promptQuestion,
        raid.rubricCriteria,
      );
      handleRaidOutcome(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sarvam Prism raid grading failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const damagePct = result
    ? Math.min(100, Math.round(result.confidence * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl border-[4px] border-black bg-slate-900 p-5 sm:p-6 text-white shadow-[0_12px_0_#000000] space-y-4 my-6">
        {/* Top Battle HUD Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-black bg-slate-950 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-black bg-red-600">
              {raid.domain === 'SDE_CODING' ? (
                <Code2 className="h-5 w-5 text-white" />
              ) : raid.domain === 'ARTS_HUMANITIES' ? (
                <Scale className="h-5 w-5 text-white" />
              ) : raid.domain === 'STEM_MATH' ? (
                <FlaskConical className="h-5 w-5 text-white" />
              ) : (
                <Swords className="h-5 w-5 text-white" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                {raid.mode.replace('_', ' ')} · {raid.bookTitle}
              </span>
              <h2 className="text-base font-black text-white leading-tight">{raid.bossName}</h2>
            </div>
          </div>

          {/* 3-Star Meter & Countdown Timer */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-4 w-4 ${
                    n <= starsWon ? 'fill-amber-400 text-amber-400' : 'fill-slate-800 text-slate-600'
                  }`}
                />
              ))}
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-amber-400 px-3 py-1 text-xs font-black text-black">
              <Clock className="h-3.5 w-3.5" />
              {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={() => {
                stopCurrentAudio();
                closeModal();
              }}
              className="rounded-xl border-2 border-black bg-red-600 p-1.5 text-white"
              aria-label="Retreat from Raid"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Damage / Mastery Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-black">
            <span className="text-amber-300">Overall Raid Damage (Sarvam Prism Mastery)</span>
            <span>{damagePct}%</span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-black bg-slate-950">
            <div
              className={`h-full transition-all duration-700 ${
                starsWon >= 2 ? 'bg-emerald-500' : starsWon === 1 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${Math.max(4, damagePct)}%` }}
            />
          </div>
        </div>

        {/* Challenge Prompt + Domain-Specific UI */}
        <div className="rounded-2xl border-2 border-black bg-white p-4 text-black space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-red-700">
              {raid.chapterTitle}
            </span>
            <button
              type="button"
              disabled={narrating}
              onClick={() => void handleListenQuestion()}
              className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-amber-100 px-2.5 py-1 text-[11px] font-black text-black hover:bg-amber-200"
            >
              {narrating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
              Listen ({selectedLanguage})
            </button>
          </div>

          <p className="text-sm font-black leading-snug">{raid.promptQuestion}</p>

          {/* 1★ / 2★ / 3★ Rubric Pills */}
          <div className="grid gap-1.5 sm:grid-cols-3">
            {raid.rubricCriteria.map((crit) => (
              <div key={crit} className="rounded-xl border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-[10px] font-bold text-zinc-700">
                {crit}
              </div>
            ))}
          </div>

          {raid.domain === 'SDE_CODING' && (
            <div>
              <label className="block text-[10px] font-black uppercase text-emerald-700 mb-1">
                Code / Architecture Scratchpad (Optional alongside Voice Defense)
              </label>
              <textarea
                rows={4}
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                className="w-full rounded-xl border-2 border-black bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:outline-none"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border-2 border-red-400 bg-red-950/80 px-3.5 py-2 text-xs font-bold text-red-200">
            {error}
          </div>
        )}

        {/* Victory / Battle Result Screen */}
        {result && (
          <div
            className={`rounded-2xl border-[3px] border-black p-4 space-y-3 ${
              starsWon >= 1 ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-black' : 'bg-red-950 text-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-6 w-6 ${
                        n <= starsWon ? 'fill-black text-black' : 'fill-black/15 text-black/40'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-lg font-black uppercase">
                  {starsWon === 3
                    ? '3★ TOTAL VICTORY!'
                    : starsWon === 2
                    ? '2★ GREAT RAID!'
                    : starsWon === 1
                    ? '1★ CITADEL BREACHED!'
                    : 'RAID REPELLED — STRIKE AGAIN!'}
                </span>
              </div>
              <span className="rounded-full border border-black bg-white/90 px-2.5 py-0.5 text-[11px] font-black text-black">
                {result.verdict} ({Math.round(result.confidence * 100)}%)
              </span>
            </div>

            <p className="text-xs font-bold">Transcript: "{result.transcript}"</p>
            <p className="text-xs font-black">{result.feedback_text}</p>

            {/* Loot Tally */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-black">
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-black bg-white px-2.5 py-0.5 text-black">
                  <Coins className="h-3.5 w-3.5 text-amber-600" /> +{lootWon.gold} Gold XP
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-black bg-fuchsia-600 px-2.5 py-0.5 text-white">
                  <Sparkles className="h-3.5 w-3.5" /> +{lootWon.elixir} Elixir
                </span>
                {lootWon.gems > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-black bg-emerald-500 px-2.5 py-0.5 text-black">
                    <Gem className="h-3.5 w-3.5" /> +{lootWon.gems} Gems
                  </span>
                )}
              </div>

              {starsWon >= 1 && (
                <button
                  type="button"
                  onClick={() => {
                    stopCurrentAudio();
                    closeModal();
                  }}
                  className="rounded-xl border-2 border-black bg-black px-4 py-1.5 text-xs font-black text-white hover:bg-slate-800"
                >
                  Return to Village
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Voice Mic + Text Defense Controls */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => (recording ? stopRecording() : void startRecording())}
            className={`flex w-full items-center justify-center gap-2.5 rounded-2xl border-[3px] border-black py-3.5 text-sm font-black text-white shadow-[0_5px_0_#000000] transition ${
              recording
                ? 'bg-red-600 voice-orb-recording'
                : 'bg-gradient-to-b from-orange-500 to-red-600 hover:brightness-110'
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Evaluating Defense (Saaras V4 + Sarvam Prism)...
              </>
            ) : recording ? (
              <>
                <Square className="h-5 w-5 fill-white" />
                Tap to Fire Attack!
              </>
            ) : (
              <>
                <Mic className="h-5 w-5" />
                Speak Your Battle Defense ({selectedLanguage})
              </>
            )}
          </button>

          <form onSubmit={handleSubmitText} className="flex gap-2">
            <input
              type="text"
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder="Or type your defense explanation..."
              className="flex-1 rounded-xl border-2 border-black bg-white px-3.5 py-2 text-xs font-bold text-black focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || (!textAnswer.trim() && !codeDraft.trim())}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-amber-400 px-4 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Attack
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
