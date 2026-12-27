import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mic,
  Send,
  Shield,
  Sparkles,
  Square,
  Swords,
  Volume2,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { BossAttackResponse, ChapterIsland, UserProfile } from '../types';
import { getBestRecorderMimeType, playBase64Audio, stopCurrentAudio } from '../utils/audio';

interface CombatHudProps {
  chapter: ChapterIsland;
  hasNextChapter: boolean;
  nextChapterGenerated?: boolean;
  generatingNext?: boolean;
  nearBoss: boolean;
  username: string;
  selectedLanguage: string;
  translations: Record<string, string>;
  onOpenShard: (shardIdx: number) => void;
  onOpenTaskGate: () => void;
  onBossUpdated: (user: UserProfile, defeated: boolean) => Promise<void>;
  onGoNextIsland: () => void;
}

export const CombatHud: React.FC<CombatHudProps> = ({
  chapter,
  hasNextChapter,
  nextChapterGenerated = true,
  generatingNext = false,
  nearBoss,
  username,
  selectedLanguage,
  translations,
  onOpenShard,
  onOpenTaskGate,
  onBossUpdated,
  onGoNextIsland,
}) => {
  const t = (text: string) => translations[text] || text;

  const [combatOpen, setCombatOpen] = useState(false);
  const [narratingBoss, setNarratingBoss] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<BossAttackResponse | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
    setTextAnswer('');
    setCombatOpen(false);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, [chapter.id]);

  // Auto-expand Combat HUD when player walks near Boss after clearing Task Gate
  useEffect(() => {
    if (nearBoss && chapter.task_completed) {
      setCombatOpen(true);
    }
  }, [nearBoss, chapter.task_completed]);

  const startRecording = async () => {
    setErrorMsg(null);
    stopCurrentAudio();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Microphone unavailable. Use the text fallback.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const baseMime = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: baseMime });
        if (blob.size < 400) {
          setErrorMsg('Recording too short. Speak for 2+ seconds.');
          return;
        }
        setSubmitting(true);
        try {
          const res = await api.bossAttackVoice(chapter.id, blob, username, selectedLanguage);
          setResult(res);
          await onBossUpdated(res.user, res.boss_defeated);
          if (res.audio_base64) {
            playBase64Audio(res.audio_base64, res.audio_mime_type);
          }
        } catch (err: unknown) {
          setErrorMsg(err instanceof Error ? err.message : 'Boss voice attack failed.');
        } finally {
          setSubmitting(false);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? `Mic permission error: ${err.message}` : 'Mic unavailable.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  // Spacebar shortcut to toggle voice recording when Boss Combat is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !combatOpen || !chapter.task_completed || submitting) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (recording) stopRecording();
      else void startRecording();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleHearBoss = async () => {
    setErrorMsg(null);
    setNarratingBoss(true);
    try {
      const res = await api.narrate(
        chapter.id,
        `${chapter.boss.intro_speech} ${chapter.boss.challenge_question}`,
        selectedLanguage,
        true,
      );
      playBase64Audio(res.audio_base64, res.mime_type);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulbul TTS failed.');
    } finally {
      setNarratingBoss(false);
    }
  };

  const handleTextStrike = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textAnswer.trim();
    if (!cleaned) return;
    setSubmitting(true);
    setErrorMsg(null);
    stopCurrentAudio();
    try {
      const res = await api.bossAttackText(chapter.id, username, cleaned, selectedLanguage);
      setResult(res);
      await onBossUpdated(res.user, res.boss_defeated);
      if (res.audio_base64) {
        playBase64Audio(res.audio_base64, res.audio_mime_type);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Boss attack failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const allShards = chapter.shards_collected.length >= chapter.knowledge_shards.length;
  const confPct = result ? Math.round(result.confidence * 100) : 0;

  return (
    <div className="pointer-events-none absolute bottom-4 left-0 right-0 z-20 flex flex-col items-center px-4">
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border-2 border-black bg-white/92 p-4 shadow-[6px_6px_0px_0px_#000000] backdrop-blur-md space-y-3">
        {/* Island Objective Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {chapter.knowledge_shards.map((s, idx) => {
              const got = chapter.shards_collected.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenShard(idx)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition ${
                    got
                      ? 'border-green-600 bg-green-50 text-green-800'
                      : 'border-zinc-300 bg-white text-zinc-700 hover:border-black'
                  }`}
                >
                  {got ? <CheckCircle2 className="h-3 w-3" /> : <Sparkles className="h-3 w-3 text-orange-600" />}
                  {t(s.title).slice(0, 16)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {!chapter.task_completed ? (
              <button
                type="button"
                onClick={onOpenTaskGate}
                className={`inline-flex items-center gap-1 rounded-xl border-2 border-black px-3 py-1 text-xs font-extrabold transition ${
                  allShards ? 'bg-orange-600 text-white animate-pulse' : 'bg-zinc-100 text-black hover:bg-zinc-200'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Task Gate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCombatOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-black px-3 py-1 text-xs font-extrabold text-white hover:bg-orange-600 transition"
              >
                <Swords className="h-3.5 w-3.5" />
                {combatOpen ? 'Hide Boss HUD' : `Fight ${t(chapter.boss.name)}`}
              </button>
            )}
          </div>
        </div>

        {/* Voice Boss Combat Panel */}
        {combatOpen && chapter.task_completed && (
          <div className="border-t border-zinc-200 pt-3 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-600 flex items-center gap-1">
                  <Shield className="h-3 w-3" /> {t(chapter.boss.name)} · {t(chapter.boss.title)}
                </p>
                <p className="text-sm font-black text-black mt-0.5">{t(chapter.boss.challenge_question)}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleHearBoss()}
                disabled={narratingBoss}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-black bg-zinc-100 px-2.5 py-1.5 text-[11px] font-extrabold hover:bg-black hover:text-white transition"
              >
                {narratingBoss ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
                Hear Boss
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-red-400 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                {errorMsg}
              </div>
            )}

            {/* Mic Orb + Spacebar + Text Fallback */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => (recording ? stopRecording() : void startRecording())}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-black text-white transition ${
                  recording
                    ? 'bg-orange-600 voice-orb-recording scale-105'
                    : 'bg-black hover:bg-orange-600 shadow-[2px_2px_0px_0px_#EA580C]'
                } disabled:opacity-50`}
                title="Click or press Spacebar to speak"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : recording ? (
                  <Square className="h-4 w-4 fill-white" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </button>

              <div className="flex-1 min-w-[200px]">
                <p className="text-[11px] font-extrabold text-zinc-700 mb-1">
                  {submitting
                    ? 'Saaras V4 + Sarvam Prism grading...'
                    : recording
                    ? `Recording (${recordSeconds}s) — Click Mic or Spacebar to Strike!`
                    : 'Speak Aloud (Mic / Spacebar) or Type Fallback:'}
                </p>
                <form onSubmit={handleTextStrike} className="flex gap-1.5">
                  <input
                    type="text"
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    placeholder="Explain in English, Hindi, Hinglish..."
                    disabled={submitting || recording}
                    className="flex-1 rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-black focus:border-black focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting || recording || !textAnswer.trim()}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white px-3 py-1.5 text-xs font-extrabold hover:bg-black hover:text-white disabled:opacity-40"
                  >
                    <Send className="h-3 w-3" /> Strike
                  </button>
                </form>
              </div>
            </div>

            {/* Sarvam Prism Confidence Meter & Result */}
            {result && (
              <div
                className={`rounded-xl border-2 p-3 text-xs space-y-2 ${
                  result.verdict === 'Mastered'
                    ? 'border-green-600 bg-green-50'
                    : result.verdict === 'Partial'
                    ? 'border-amber-500 bg-amber-50'
                    : 'border-red-500 bg-red-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-black">
                  <span>
                    {result.verdict} · -{result.boss_damage} Boss HP (Remaining: {result.boss_hp_remaining}%)
                  </span>
                  <span>Prism Confidence: {confPct}%</span>
                </div>

                <div className="h-2 w-full rounded-full border border-black bg-white overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      result.verdict === 'Mastered'
                        ? 'bg-green-600'
                        : result.verdict === 'Partial'
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.max(5, confPct)}%` }}
                  />
                </div>

                <p className="text-zinc-800">
                  <span className="font-bold">Transcript:</span> "{result.transcript}"
                </p>
                <p className="text-black font-semibold">{result.feedback_text}</p>

                <div className="flex items-center justify-between pt-1">
                  {result.xp_awarded > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-black px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      <Zap className="h-3 w-3 fill-orange-400 text-orange-400" />+{result.xp_awarded} XP
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-red-800">Strike again using the hint!</span>
                  )}

                  {result.boss_defeated && hasNextChapter && (
                    <button
                      type="button"
                      disabled={generatingNext}
                      onClick={onGoNextIsland}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-green-600 px-3 py-1 text-xs font-extrabold text-white hover:bg-green-700 disabled:opacity-60"
                    >
                      {generatingNext ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generating Ch {chapter.chapter_number + 1} Island...
                        </>
                      ) : nextChapterGenerated ? (
                        <>
                          Cross Bridge to Next Island <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Build &amp; Cross to Chapter {chapter.chapter_number + 1} <Sparkles className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
