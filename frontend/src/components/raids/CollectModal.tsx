import React, { useEffect, useRef, useState } from 'react';
import { Clock, Coins, Loader2, Mic, Send, Sparkles, Square, Volume2, X } from 'lucide-react';
import { api } from '../../api';
import { useVillageStore } from '../../store/useVillageStore';
import type { UserProfile } from '../../types';
import { getBestRecorderMimeType, playBase64Audio, stopCurrentAudio } from '../../utils/audio';

interface CollectModalProps {
  username: string;
  selectedLanguage: string;
  fallbackChapterId: number;
  onUserSync: (user: UserProfile) => void;
}

export const CollectModal: React.FC<CollectModalProps> = ({
  username,
  selectedLanguage,
  fallbackChapterId,
  onUserSync,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const closeModal = useVillageStore((s) => s.closeModal);
  const completeCollect = useVillageStore((s) => s.completeCollect);

  const [secondsLeft, setSecondsLeft] = useState(15);
  const [recording, setRecording] = useState(false);
  const [grading, setGrading] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; transcript?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (activeModal !== 'COLLECT') return;
    setSecondsLeft(15);
    setFeedback(null);
    setError(null);
    setTextAnswer('');

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeModal, selectedId]);

  if (activeModal !== 'COLLECT') return null;
  const building = buildings.find((b) => b.id === selectedId);
  if (!building) return null;

  const chapterId = building.backendChapterId || fallbackChapterId;
  const goldLoot = Math.max(40, building.pendingCollectAmount || 45);
  const elixirLoot = Math.round(goldLoot * 0.65);

  const handlePlayPrompt = async () => {
    setError(null);
    setNarrating(true);
    try {
      const res = await api.narrate(chapterId, building.promptQuestion, selectedLanguage, true);
      playBase64Audio(res.audio_base64, res.mime_type);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Narration failed.');
    } finally {
      setNarrating(false);
    }
  };

  const finishWithResponse = (verdict: string, feedbackText: string, transcript: string, user: UserProfile) => {
    onUserSync(user);
    const passed = verdict === 'Mastered' || verdict === 'Partial';
    if (passed) {
      completeCollect(building.id, goldLoot, elixirLoot);
      setFeedback({
        ok: true,
        transcript,
        text: `${verdict}! Loot burst: +${goldLoot} Gold XP & +${elixirLoot} Elixir Recall! ${feedbackText}`,
      });
    } else {
      setFeedback({
        ok: false,
        transcript,
        text: `${verdict}: ${feedbackText}`,
      });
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
        setGrading(true);
        try {
          const res = await api.bossAttackVoice(
            chapterId,
            blob,
            username,
            selectedLanguage,
            building.promptQuestion,
            building.concepts,
          );
          if (res.audio_base64) playBase64Audio(res.audio_base64, res.audio_mime_type);
          finishWithResponse(res.verdict, res.feedback_text, res.transcript, res.user);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Sarvam voice flashcard check failed.');
        } finally {
          setGrading(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission unavailable. Use the quick recall input below!');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const submitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textAnswer.trim()) return;
    setError(null);
    setGrading(true);
    try {
      const res = await api.bossAttackText(
        chapterId,
        username,
        textAnswer.trim(),
        selectedLanguage,
        building.promptQuestion,
        building.concepts,
      );
      if (res.audio_base64) playBase64Audio(res.audio_base64, res.audio_mime_type);
      finishWithResponse(res.verdict, res.feedback_text, res.transcript, res.user);
      setTextAnswer('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sarvam grading failed.');
    } finally {
      setGrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border-[4px] border-black bg-amber-50 p-6 shadow-[0_10px_0_#000000] space-y-4">
        {/* Top Banner */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-black bg-amber-300 px-3 py-0.5 text-[11px] font-black text-black">
              <Coins className="h-3.5 w-3.5 text-amber-900" />
              SPACED REPETITION COLLECT · +{goldLoot} XP / +{elixirLoot} ELIXIR
            </span>
            <h2 className="mt-2 text-lg font-black text-black">{building.name}</h2>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-xl border-2 border-black px-2.5 py-1 text-xs font-black ${
                secondsLeft <= 4 ? 'bg-red-600 text-white animate-pulse' : 'bg-white text-black'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
            <button
              type="button"
              onClick={() => {
                stopCurrentAudio();
                closeModal();
              }}
              className="rounded-xl border-2 border-black bg-red-600 p-1.5 text-white shadow-[0_3px_0_#000000]"
              aria-label="Close Collect Modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 15s Voice Recall Question */}
        <div className="rounded-2xl border-2 border-black bg-white p-4 shadow-[0_4px_0_#000000] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-orange-600">
              15-Second Recall Prompt
            </span>
            <button
              type="button"
              disabled={narrating}
              onClick={() => void handlePlayPrompt()}
              className="inline-flex items-center gap-1 rounded-lg border border-black bg-zinc-100 px-2 py-0.5 text-[10px] font-extrabold text-black hover:bg-zinc-200"
            >
              {narrating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
              Hear Prompt
            </button>
          </div>
          <p className="text-sm font-black text-black leading-snug">{building.promptQuestion}</p>
        </div>

        {error && (
          <div className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
            {error}
          </div>
        )}

        {feedback ? (
          <div
            className={`rounded-2xl border-2 border-black p-4 space-y-2 ${
              feedback.ok ? 'bg-emerald-100 text-emerald-950' : 'bg-red-100 text-red-950'
            }`}
          >
            {feedback.transcript && (
              <p className="text-xs font-bold opacity-80">You said: "{feedback.transcript}"</p>
            )}
            <p className="text-xs font-black leading-relaxed">{feedback.text}</p>
            {feedback.ok && (
              <button
                type="button"
                onClick={closeModal}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-black px-4 py-2 text-xs font-black text-white hover:bg-orange-600"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Back to Village
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={grading}
              onClick={() => (recording ? stopRecording() : void startRecording())}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-black py-3 text-sm font-black text-white shadow-[0_4px_0_#000000] transition ${
                recording
                  ? 'bg-red-600 voice-orb-recording'
                  : 'bg-gradient-to-b from-orange-500 to-orange-700 hover:brightness-110'
              }`}
            >
              {grading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scoring via Saaras V4 + Sarvam Prism...
                </>
              ) : recording ? (
                <>
                  <Square className="h-4 w-4 fill-white" />
                  Tap to Submit Voice Answer
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  Tap &amp; Speak Recall Answer ({selectedLanguage})
                </>
              )}
            </button>

            <form onSubmit={submitText} className="flex gap-2">
              <input
                type="text"
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                placeholder="Or type quick recall answer..."
                className="flex-1 rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-bold focus:outline-none"
              />
              <button
                type="submit"
                disabled={grading || !textAnswer.trim()}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-black px-3.5 py-2 text-xs font-black text-white hover:bg-orange-600 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Claim
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
