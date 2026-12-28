import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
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
import { getBestRecorderMimeType, playBase64Audio, playSfx, stopCurrentAudio } from '../../utils/audio';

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
      <path d="M22 40 C10 22, 16 8, 30 18 L34 34 Z" fill="#dc2626" stroke="#000" strokeWidth="3" />
      <path d="M78 40 C90 22, 84 8, 70 18 L66 34 Z" fill="#dc2626" stroke="#000" strokeWidth="3" />
      <circle cx="50" cy="54" r="28" fill={hp <= 0 ? '#3f3f46' : '#7f1d1d'} stroke="#000" strokeWidth="3" />
      <polygon points="33,47 45,51 36,56" fill={hp <= 0 ? '#71717a' : '#facc15'} />
      <polygon points="67,47 55,51 64,56" fill={hp <= 0 ? '#71717a' : '#facc15'} />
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
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [starsEarned, setStarsEarned] = useState<0 | 1 | 2 | 3>(0);
  const [raidFinished, setRaidFinished] = useState(false);
  const [demonHp, setDemonHp] = useState(100);
  const [hitFlash, setHitFlash] = useState(false);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [demonSpeaking, setDemonSpeaking] = useState(false);
  const [codeDraft, setCodeDraft] = useState('');
  const [textAnswer, setTextAnswer] = useState('');
  const [lastResult, setLastResult] = useState<BossAttackResponse | null>(null);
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
    setStage(0);
    setStarsEarned(0);
    setRaidFinished(false);
    setDemonHp(100);
    setHitFlash(false);
    setCodeDraft(raid.codeSnippet || '');
    setTextAnswer('');
    setLastResult(null);
    setLootWon({ gold: 0, elixir: 0, gems: 0 });
    setError(null);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeModal, raid]);

  if (activeModal !== 'RAID' || !raid) return null;

  const chapterId = raid.backendChapterId || fallbackChapterId;
  const activeQuestion = raid.questions[stage] || raid.promptQuestion;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const finalizeVictory = (finalStars: 0 | 1 | 2 | 3, gold: number, elixir: number, gems: number) => {
    setRaidFinished(true);
    playSfx(finalStars >= 1 ? 'level_up' : 'select');
    completeRaid(raid.id, finalStars, gold, elixir, gems);
  };

  const handleStageResult = (res: BossAttackResponse) => {
    onUserSync(res.user);
    setLastResult(res);
    setTextAnswer('');

    if (res.audio_base64) {
      setDemonSpeaking(true);
      playBase64Audio(res.audio_base64, res.audio_mime_type, () => setDemonSpeaking(false));
    }

    const passedStage = res.verdict === 'Mastered' || res.verdict === 'Partial';
    if (!passedStage) {
      setHitFlash(false);
      return;
    }

    playSfx('collect');
    setHitFlash(true);
    window.setTimeout(() => setHitFlash(false), 450);

    const nextStars = Math.min(3, starsEarned + 1) as 0 | 1 | 2 | 3;
    const newHp = Math.max(0, 100 - Math.round((nextStars / 3) * 100));
    const stageGold = res.verdict === 'Mastered' ? 60 : 40;
    const stageElixir = res.verdict === 'Mastered' ? 35 : 20;
    const stageGems = nextStars === 3 ? 3 : nextStars === 2 ? 1 : 0;

    const totalGold = lootWon.gold + stageGold;
    const totalElixir = lootWon.elixir + stageElixir;
    const totalGems = lootWon.gems + stageGems;

    setStarsEarned(nextStars);
    setDemonHp(newHp);
    setLootWon({ gold: totalGold, elixir: totalElixir, gems: totalGems });

    if (stage < 2) {
      setStage((stage + 1) as 0 | 1 | 2);
    } else {
      finalizeVictory(nextStars, totalGold, totalElixir, totalGems);
    }
  };

  const handleListenQuestion = async () => {
    setError(null);
    setNarrating(true);
    try {
      const res = await api.narrate(chapterId, activeQuestion, selectedLanguage, true);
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
            activeQuestion,
            raid.rubricCriteria,
          );
          handleStageResult(res);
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
      setError('Microphone permission denied. Type your battle defense below!');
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
        activeQuestion,
        raid.rubricCriteria,
      );
      handleStageResult(res);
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
                3-STAR DEMON RAID · STAGE {stage + 1}/3 ({raid.mode.replace('_', ' ')})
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
                  className={`h-5 w-5 transition-transform duration-300 ${
                    n <= starsEarned
                      ? 'fill-amber-400 text-amber-300 scale-110'
                      : 'fill-slate-800 text-slate-600'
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

        {/* Dedicated CoC-Style 3-Star Victory Screen */}
        {raidFinished ? (
          <div className="rounded-3xl border-[4px] border-black bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 p-6 text-center text-black shadow-[0_8px_0_#000000] space-y-5">
            <div className="flex items-center justify-center gap-3">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-14 w-14 drop-shadow-[0_4px_0_#090d16] ${
                    n <= starsEarned ? 'fill-yellow-200 text-black' : 'fill-black/20 text-black/40'
                  }`}
                />
              ))}
            </div>

            <div>
              <h3 className="coc-text text-3xl uppercase">
                {starsEarned === 3
                  ? '3-STAR TOTAL VICTORY!'
                  : starsEarned >= 1
                  ? `${starsEarned}-STAR RAID VICTORY!`
                  : 'RAID COMPLETE!'}
              </h3>
              <p className="mt-1 text-xs font-black text-amber-950">
                {lastResult?.feedback_text}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-sm font-black">
              <span className="coc-bevel inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-black">
                <Coins className="h-4 w-4 text-amber-600" /> +{lootWon.gold} XP
              </span>
              <span className="coc-bevel inline-flex items-center gap-1.5 rounded-2xl bg-fuchsia-600 px-4 py-2 text-white">
                <Sparkles className="h-4 w-4" /> +{lootWon.elixir} Recall
              </span>
              {lootWon.gems > 0 && (
                <span className="coc-bevel inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-2 text-black">
                  <Gem className="h-4 w-4" /> +{lootWon.gems} Gems
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                stopCurrentAudio();
                closeModal();
              }}
              className="coc-bevel-lg inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-400 to-green-700 px-7 py-3 text-base text-white hover:brightness-110"
            >
              <span className="coc-text-sm text-base">Return Home to Village</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <>
            {/* Live Sarvam Pipeline Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-500/40 bg-orange-950/35 px-3 py-1.5 text-[10px] font-extrabold text-orange-200">
              <span className="inline-flex items-center gap-1">
                <Cpu className="h-3.5 w-3.5 text-orange-400" />
                Sarvam AI Stack: Bulbul V4 · Saaras V4 STT · Sarvam Prism · 105B Conversations
              </span>
              <div className="flex items-center gap-2">
                {starsEarned >= 1 && (
                  <button
                    type="button"
                    onClick={() => finalizeVictory(starsEarned, lootWon.gold, lootWon.elixir, lootWon.gems)}
                    className="rounded-lg border border-black bg-amber-300 px-2.5 py-0.5 text-[10px] font-black text-black hover:bg-amber-200"
                  >
                    Finish &amp; Claim {starsEarned}★
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openModal('CODE_CONSOLE')}
                  className="inline-flex items-center gap-1 rounded-lg border border-black bg-emerald-400 px-2.5 py-0.5 text-[10px] font-black text-black hover:bg-emerald-300"
                >
                  <Terminal className="h-3 w-3" /> Open Code Lab
                </button>
              </div>
            </div>

            {/* Demon Avatar + HP + Active Stage Question */}
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border-[3px] border-black bg-slate-800/90 p-4">
              <DemonAvatar hitFlash={hitFlash} hp={demonHp} speaking={demonSpeaking} />

              <div className="flex-1 w-full space-y-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-black">
                    <span className="text-red-300">Demon HP · Stage {stage + 1} of 3</span>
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
                      Earn Star {stage + 1}★:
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
                  <p className="text-sm font-black leading-snug">{activeQuestion}</p>
                </div>
              </div>
            </div>

            {raid.domain === 'SDE_CODING' && (
              <div>
                <label className="block text-[10px] font-black uppercase text-emerald-400 mb-1">
                  Code / Complexity Defense Notes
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

            {/* Intermediate Stage Feedback Toast */}
            {lastResult && (
              <div className="rounded-xl border-2 border-black bg-slate-800 px-4 py-2.5 text-xs space-y-1">
                <p className="font-bold text-slate-300">Transcript: "{lastResult.transcript}"</p>
                <p className="font-black text-amber-300">
                  {lastResult.verdict} ({Math.round(lastResult.confidence * 100)}%) — {lastResult.feedback_text}
                </p>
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
                    Grading Stage {stage + 1} with Saaras V4 + Sarvam Prism...
                  </>
                ) : recording ? (
                  <>
                    <Square className="h-5 w-5 fill-white" />
                    Tap to Strike Demon!
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" />
                    Speak Answer for Star {stage + 1}★ ({selectedLanguage})
                  </>
                )}
              </button>

              <form onSubmit={handleSubmitText} className="flex gap-2">
                <input
                  type="text"
                  value={textAnswer}
                  onChange={(e) => setTextAnswer(e.target.value)}
                  placeholder={`Or type Stage ${stage + 1} defense...`}
                  className="flex-1 rounded-xl border-2 border-black bg-white px-3.5 py-2 text-xs font-bold text-black focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting || (!textAnswer.trim() && !codeDraft.trim())}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-amber-400 px-4 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Strike
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
