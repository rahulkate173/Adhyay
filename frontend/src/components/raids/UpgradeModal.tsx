import React, { useState } from 'react';
import { ArrowUpCircle, CheckCircle2, Hammer, Loader2, Lock, Mic, Send, Sparkles, Square, X } from 'lucide-react';
import { api } from '../../api';
import { useVillageStore } from '../../store/useVillageStore';
import type { UserProfile, WorldDetail } from '../../types';
import { getBestRecorderMimeType, playBase64Audio, playSfx } from '../../utils/audio';

interface UpgradeModalProps {
  username: string;
  selectedLanguage: string;
  fallbackChapterId: number;
  onUserSync: (user: UserProfile) => void;
  onWorldUpdated: (world: WorldDetail) => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  username,
  selectedLanguage,
  fallbackChapterId,
  onUserSync,
  onWorldUpdated,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const townHallLevel = useVillageStore((s) => s.townHallLevel);
  const wallet = useVillageStore((s) => s.wallet);
  const closeModal = useVillageStore((s) => s.closeModal);
  const upgradeBuilding = useVillageStore((s) => s.upgradeBuilding);
  const canUpgradeTownHall = useVillageStore((s) => s.canUpgradeTownHall);

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (activeModal !== 'UPGRADE') return null;
  const building = buildings.find((b) => b.id === selectedId);
  if (!building) return null;

  const isTownHall = building.type === 'TOWN_HALL';
  const isLocked = building.level === 0;
  const thEligibility = isTownHall ? canUpgradeTownHall() : { eligible: true };
  const chapterId = building.backendChapterId || fallbackChapterId;
  const costGold = isTownHall ? townHallLevel * 120 : isLocked ? 80 : building.level === 1 ? 90 : 140;
  const costElixir = isTownHall ? townHallLevel * 60 : isLocked ? 40 : building.level === 1 ? 45 : 75;
  const canAfford = wallet.goldXP >= costGold && wallet.elixirRecall >= costElixir;

  const handleTownHallUpgrade = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = upgradeBuilding(building.id);
      if (!res.ok) {
        setError(res.reason || 'Town Hall prerequisites not met yet.');
        return;
      }
      playSfx('level_up');
      const nextChapterNum = townHallLevel + 1;
      if (building.backendWorldId) {
        try {
          const updatedWorld = await api.generateNextChapter(
            building.backendWorldId,
            nextChapterNum,
            username,
            selectedLanguage,
          );
          onWorldUpdated(updatedWorld);
        } catch {
          // Local village tier still unlocks cleanly even if optional world chapter was already built
        }
      }
      setStatusMsg(`Town Hall Upgraded to Tier ${nextChapterNum}! Fog lifted for Chapter ${nextChapterNum}!`);
    } finally {
      setBusy(false);
    }
  };

  const applyConceptUpgrade = (verdict: string, feedbackText: string, user: UserProfile) => {
    onUserSync(user);
    if (verdict === 'Mastered' || verdict === 'Partial') {
      const res = upgradeBuilding(building.id);
      if (res.ok) {
        playSfx('level_up');
        setStatusMsg(`Upgrade Complete (${verdict})! Spent ${costGold} XP & ${costElixir} Recall -> Lv ${Math.min(3, building.level + 1)} (+1 Gem)!`);
      } else {
        setError(res.reason || 'Not enough XP/Recall yet!');
      }
    } else {
      setError(`${verdict}: ${feedbackText}`);
    }
  };

  const handleVoiceCheck = async () => {
    if (recording) return;
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
        setRecording(false);
        if (blob.size === 0) return;
        setBusy(true);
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
          applyConceptUpgrade(res.verdict, res.feedback_text, res.user);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Sarvam upgrade verification failed.');
        } finally {
          setBusy(false);
        }
      };
      setRecording(true);
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 6500);
    } catch {
      setError('Microphone permission unavailable. Type your explanation below to upgrade.');
    }
  };

  const handleTextCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerText.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.bossAttackText(
        chapterId,
        username,
        answerText.trim(),
        selectedLanguage,
        building.promptQuestion,
        building.concepts,
      );
      if (res.audio_base64) playBase64Audio(res.audio_base64, res.audio_mime_type);
      applyConceptUpgrade(res.verdict, res.feedback_text, res.user);
      setAnswerText('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sarvam upgrade check failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border-[4px] border-black bg-white p-6 shadow-[0_10px_0_#000000] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-black bg-emerald-100 px-3 py-0.5 text-[11px] font-black text-emerald-950">
              <Hammer className="h-3.5 w-3.5 text-emerald-700" />
              {isTownHall ? `TOWN HALL UPGRADE (TIER ${townHallLevel} → ${Math.min(3, townHallLevel + 1)})` : `UPGRADE BUILDING (LV ${building.level} → ${Math.min(3, building.level + 1)})`}
            </span>
            <h2 className="mt-2 text-lg font-black text-black">{building.name}</h2>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl border-2 border-black bg-red-600 p-1.5 text-white shadow-[0_3px_0_#000000]"
            aria-label="Close Upgrade Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLocked && townHallLevel < building.chapterIndex ? (
          <div className="rounded-2xl border-2 border-black bg-zinc-100 p-4 text-center space-y-2">
            <Lock className="h-7 w-7 text-amber-600 mx-auto" />
            <p className="text-sm font-black text-black">Requires Town Hall Lv {building.chapterIndex}</p>
            <p className="text-xs font-semibold text-zinc-600">
              Collect bubbles or win an ATTACK! Voice Raid to hit 250 XP, upgrade Town Hall to Lv 2, then unlock &amp; build this chapter for {costGold} XP + {costElixir} Recall!
            </p>
          </div>
        ) : statusMsg ? (
          <div className="rounded-2xl border-2 border-black bg-emerald-100 p-4 space-y-3">
            <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              <span>{statusMsg}</span>
            </div>
            <button
              type="button"
              onClick={closeModal}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-black px-4 py-2 text-xs font-black text-white hover:bg-orange-600"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" /> View Evolved Landmark
            </button>
          </div>
        ) : isTownHall ? (
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-black bg-amber-50 p-4 space-y-2 text-xs font-bold text-black">
              <p>{building.conceptSummary}</p>
              <div className="flex flex-wrap gap-2 text-[11px] font-black">
                <span className={`rounded-full border border-black px-2.5 py-0.5 ${canAfford ? 'bg-emerald-200 text-emerald-950' : 'bg-red-100 text-red-900'}`}>
                  Cost: {costGold} XP + {costElixir} Recall
                </span>
                <span className="rounded-full border border-black bg-sky-100 px-2.5 py-0.5 text-sky-950">
                  Reward: +5 Gems &amp; Ch {townHallLevel + 1} Unlock
                </span>
              </div>
              {!thEligibility.eligible && (
                <p className="rounded-xl border border-amber-400 bg-white px-3 py-2 text-amber-950 font-extrabold">
                  Requirement: {thEligibility.reason}
                </p>
              )}
            </div>

            {error && (
              <div className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy || !thEligibility.eligible || townHallLevel >= 3}
              onClick={() => void handleTownHallUpgrade()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-black bg-gradient-to-b from-emerald-400 to-green-600 py-3 text-sm font-black text-white shadow-[0_4px_0_#000000] hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpCircle className="h-4 w-4" />}
              {townHallLevel >= 3 ? 'Max Citadel Tier Reached!' : `Upgrade Town Hall & Unlock Chapter ${townHallLevel + 1}`}
            </button>
          </div>
        ) : building.level >= 3 ? (
          <div className="rounded-2xl border-2 border-black bg-amber-50 p-4 text-center space-y-1">
            <Sparkles className="h-6 w-6 text-amber-600 mx-auto" />
            <p className="text-sm font-black text-black">Maxed Level 3 Citadel!</p>
            <p className="text-xs font-semibold text-zinc-600">Use ATTACK! to earn 3-Star mastery gems on this book.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-black bg-zinc-50 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-orange-600">
                  {isLocked ? 'Unlock & Construct Chapter Spire' : 'Guided Upgrade Concept Check'}
                </span>
                <span className={`rounded-full border border-black px-2 py-0.5 text-[10px] font-black ${canAfford ? 'bg-emerald-200 text-emerald-950' : 'bg-red-100 text-red-900'}`}>
                  Cost: {costGold} XP + {costElixir} Recall
                </span>
              </div>
              <p className="text-sm font-black text-black">{building.promptQuestion}</p>
            </div>

            {error && (
              <div className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleVoiceCheck()}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-black py-3 text-xs font-black text-white shadow-[0_4px_0_#000000] ${
                recording ? 'bg-red-600 animate-pulse' : 'bg-gradient-to-b from-emerald-500 to-green-700'
              }`}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Upgrading Structure via Sarvam Prism...
                </>
              ) : recording ? (
                <>
                  <Square className="h-4 w-4 fill-white" /> Listening (~6s)...
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" /> Explain Concept Aloud to Upgrade Lv {building.level + 1}
                </>
              )}
            </button>

            <form onSubmit={handleTextCheck} className="flex gap-2">
              <input
                type="text"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Or type your concept explanation..."
                className="flex-1 rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-bold focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !answerText.trim()}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-black px-3.5 py-2 text-xs font-black text-white hover:bg-orange-600 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Upgrade
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
