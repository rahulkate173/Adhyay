import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Code2,
  Coins,
  Cpu,
  Flame,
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
  Terminal,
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

const DemonAvatar: React.FC<{ hitFlash: boolean; hp: number; speaking: boolean }> = ({
  hitFlash,
  hp,
  speaking,
}) => (
  <div
    className={`relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-[3px] border-black bg-gradient-to-b from-red-900 to-slate-950 shadow-[0_4px_0_#000000] transition-transform ${
      hitFlash ? 'scale-95 bg-red-600' : speaking ? 'scale-105' : ''
    }`}
  >
    <svg viewBox="0 0 100 100" className="h-20 w-20" aria-label="Book Boss Demon">
      {/* Curved Obsidian Horns */}
      <path d="M22 40 C10 22, 16 8, 30 18 L34 34 Z" fill="#dc2626" stroke="#000" strokeWidth="3" />
      <path d="M78 40 C90 22, 84 8, 70 18 L66 34 Z" fill="#dc2626" stroke="#000" strokeWidth="3" />
      {/* Demon Head */}
      <circle cx="50" cy="54" r="28" fill={hp <= 0 ? '#3f3f46' : '#7f1d1d'} stroke="#000" strokeWidth="3" />
      {/* Glowing Eyes */}
      <polygon points="33,47 45,51 36,56" fill={hp <= 0 ? '#71717a' : '#facc15'} />
      <polygon points="67,47 55,51 64,56" fill={hp <= 0 ? '#71717a' : '#facc15'} />
      {/* Fanged Grin */}
      <path d="M35 67 Q50 76 65 67" stroke="#000" strokeWidth="3" fill="none" />
      <polygon points="39,68 43,75 46,69" fill="#fff" />
      <polygon points="54,69 57,75 61,68" fill="#fff" />
    </svg>
    {speaking && (
      <span className="absolute -top-2 -right-2 rounded-full border-2 border-black bg-amber-300 px-1.5 py-0.5 text-[9px] font-black text-black animate-bounce">
        Bulbul TTS
      </span>
    )}
  </div>
);

export const RaidModal: React.FC<RaidModalProps> = ({
  username,
  selectedLanguage,
  fallbackChapterId,
  onUserSync,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const raid = useVillageStore((s) => s.activeRaid);
  const closeModal = useVillageStore((s) => s.closeModal);
  const openModal = useVillageStore((s) => s.openModal);
  const completeRaid = useVillageStore((s) => s.completeRaid);

  const [secondsLeft, setSecondsLeft] = useState(180);
  const [demonHp, setDemonHp] = useState(100);
  const [hitFlash, setHitFlash] = useState(false);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [demonSpeaking, setDemonSpeaking] = useState(false);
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
    setDemonHp(100);
    setHitFlash(false);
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
    const dmg = Math.max(stars === 3 ? 100 : stars === 2 ? 100 : stars === 1 ? 50 : 10, res.boss_damage || 0);
    setDemonHp((prev) => Math.max(0, prev - dmg));
    setHitFlash(true);
    window.setTimeout(() => setHitFlash(false), 450);

    const gold = stars === 3 ? 180 : stars === 2 ? 140 : stars === 1 ? 80 : 15;
    const elixir = stars === 3 ? 90 : stars === 2 ? 65 : stars === 1 ? 35 : 10;
    const gems = stars === 3 ? 5 : stars === 2 ? 2 : 0;

    setStarsWon(stars);
    setLootWon({ gold, elixir, gems });
    setResult(res);
    completeRaid(raid.id, stars, gold, elixir, gems);

    if (res.audio_base64) {
      setDemonSpeaking(true);
      playBase64Audio(res.audio_base64, res.audio_mime_type, () => setDemonSpeaking(false));
    }
  };

  const handleListenQuestion = async () => {
    setError(null);
    setNarrating(true);
    try {
      const res = await api.narrate(chapterId, raid.promptQuestion, selectedLanguage, true);
      setDemonSpeaking(true);
      playBase64Audio(res.audio_base64, res.mime_type, () => setDemonSpeaking(false));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to speak Demon question.');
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
          setError(err instanceof Error ? err.message : 'Sarvam voice interview evaluation failed.');
        } finally {
          setSubmitting(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission denied. Use the text/code interview input below!');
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
        ? `${textAnswer.trim()}\n\nCode Defense:\n${codeDraft.trim()}`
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
      setError(err instanceof Error ? err.message : 'Sarvam Prism interview grading failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl border-[4px] border-black bg-gradient-to-b from-slate-900 to-slate-950 p-5 sm:p-6 text-white shadow-[0_12px_0_#000000] space-y-4 my-4">
        {/* Top Battle HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-black bg-black/60 px-4 py-3">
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
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-amber-400">
                <Flame className="h-3 w-3 text-red-500" />
                INTERVIEW WITH DEMON · {raid.mode.replace('_', ' ')}
              </span>
              <h2 className="text-base font-black text-white leading-tight">
                {raid.bossName} ({raid.bookTitle})
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1">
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
              aria-label="Retreat from Demon Interview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Sarvam Pipeline Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-500/40 bg-orange-950/35 px-3 py-1.5 text-[10px] font-extrabold text-orange-200">
          <span className="inline-flex items-center gap-1">
            <Cpu className="h-3.5 w-3.5 text-orange-400" />
            Sarvam AI Stack Active: Bulbul V4 (Demon Voice) · Saaras V4 (Indic STT) · Sarvam Prism (Scoring) · 105B Conversations (Counter-Hints)
          </span>
          <button
            type="button"
            onClick={() => openModal('CODE_CONSOLE')}
            className="inline-flex items-center gap-1 rounded-lg border border-black bg-emerald-400 px-2.5 py-0.5 text-[10px] font-black text-black hover:bg-emerald-300"
          >
            <Terminal className="h-3 w-3" /> Open Live Code Console
          </button>
        </div>

        {/* Demon Avatar + HP + Question Speech Bubble */}
        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border-[3px] border-black bg-slate-800/90 p-4">
          <DemonAvatar hitFlash={hitFlash} hp={demonHp} speaking={demonSpeaking} />

          <div className="flex-1 w-full space-y-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-black">
                <span className="text-red-300">Demon HP ({raid.chapterTitle})</span>
                <span className="text-amber-300">{demonHp}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-black bg-slate-950">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-orange-400 transition-all duration-500"
                  style={{ width: `${Math.max(0, demonHp)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border-2 border-black bg-white p-3.5 text-black space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-red-700">
                  Demon Interviewer Challenges You:
                </span>
                <button
                  type="button"
                  disabled={narrating}
                  onClick={() => void handleListenQuestion()}
                  className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-amber-300 px-2.5 py-0.5 text-[10px] font-black text-black hover:bg-amber-200"
                >
                  {narrating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
                  Demon Speak ({selectedLanguage})
                </button>
              </div>
              <p className="text-sm font-black leading-snug">{raid.promptQuestion}</p>

              <div className="grid gap-1.5 sm:grid-cols-3 pt-1">
                {raid.rubricCriteria.map((crit) => (
                  <div
                    key={crit}
                    className="rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-[10px] font-bold text-zinc-700"
                  >
                    {crit}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Inline Code Defense Box for Coding Books */}
        {raid.domain === 'SDE_CODING' && (
          <div>
            <label className="block text-[10px] font-black uppercase text-emerald-400 mb-1">
              Code / Complexity Defense Notes (or click Open Live Code Console above to execute!)
            </label>
            <textarea
              rows={3}
              value={codeDraft}
              onChange={(e) => setCodeDraft(e.target.value)}
              className="w-full rounded-xl border-2 border-black bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:outline-none"
            />
          </div>
        )}

        {error && (
          <div className="rounded-xl border-2 border-red-400 bg-red-950/80 px-3.5 py-2 text-xs font-bold text-red-200">
            {error}
          </div>
        )}

        {/* Demon Reply / Victory Result */}
        {result && (
          <div
            className={`rounded-2xl border-[3px] border-black p-4 space-y-2.5 ${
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
                <span className="text-base font-black uppercase">
                  {starsWon === 3
                    ? '3★ DEMON VANQUISHED!'
                    : starsWon === 2
                    ? '2★ DEMON DEFEATED!'
                    : starsWon === 1
                    ? '1★ GATE BREACHED!'
                    : 'DEMON COUNTERS — DEFEND AGAIN!'}
                </span>
              </div>
              <span className="rounded-full border border-black bg-white/95 px-2.5 py-0.5 text-[11px] font-black text-black">
                Prism: {result.verdict} ({Math.round(result.confidence * 100)}%)
              </span>
            </div>

            <p className="text-xs font-bold">Your Answer (Saaras STT): "{result.transcript}"</p>
            <p className="text-xs font-black">Demon Response (105B + Bulbul TTS): {result.feedback_text}</p>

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
                  Claim Victory &amp; Return to Village
                </button>
              )}
            </div>
          </div>
        )}

        {/* Voice Mic & Text Answer Controls */}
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
                Grading with Saaras V4 + Sarvam Prism...
              </>
            ) : recording ? (
              <>
                <Square className="h-5 w-5 fill-white" />
                Tap to Deliver Interview Answer!
              </>
            ) : (
              <>
                <Mic className="h-5 w-5" />
                Speak Interview Defense to Demon ({selectedLanguage})
              </>
            )}
          </button>

          <form onSubmit={handleSubmitText} className="flex gap-2">
            <input
              type="text"
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              placeholder="Or type your answer / rebuttal to the Demon..."
              className="flex-1 rounded-xl border-2 border-black bg-white px-3.5 py-2 text-xs font-bold text-black focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || (!textAnswer.trim() && !codeDraft.trim())}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-amber-400 px-4 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Strike Demon
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
