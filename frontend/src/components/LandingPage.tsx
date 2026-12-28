import React from 'react';
import {
  ArrowRight,
  Box,
  Cpu,
  Globe2,
  KeyRound,
  LogIn,
  Mic,
  Play,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import type { HealthStatus, LanguageOption, WorldSummary } from '../types';

interface LandingPageProps {
  worlds: WorldSummary[];
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  health: HealthStatus | null;
  onOpenAuth: (tab?: 'login' | 'register') => void;
  onInstantDemo: (worldId?: number) => void;
  onOpenFreeLibrary: () => void;
  onOpenLeaderboard: () => void;
}

const SARVAM_PRODUCTS = [
  {
    name: 'Document AI',
    tag: 'sarvam-vision-v1',
    desc: 'Extracts clean chapter Markdown from any uploaded book or study PDF.',
  },
  {
    name: 'Sarvam 105B',
    tag: 'reasoning_effort: null',
    desc: 'Procedurally builds 4 themed 3D islands, shards, SVG diagrams, and bosses.',
  },
  {
    name: '105B Conversations',
    tag: 'Socratic Boss AI',
    desc: 'Delivers dynamic in-character Boss taunts and hints tied to your shards.',
  },
  {
    name: 'Saaras V4',
    tag: 'saaras:v4 STT',
    desc: 'Understands spoken Boss Fight answers in 22 Indian languages & Hinglish.',
  },
  {
    name: 'Bulbul V4 Flash',
    tag: 'Hash-Cached WAV',
    desc: 'Narrates Knowledge Shards & Boss questions with zero replay credit cost.',
  },
  {
    name: 'Sarvam Prism',
    tag: 'Calibrated Grader',
    desc: 'Scores spoken explanations into calibrated probabilities driving Boss HP & XP.',
  },
  {
    name: 'Mayura / Translate',
    tag: '11 Indian Languages',
    desc: 'Translates islands, shards, task gates, and Boss dialogue on demand.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  worlds,
  languages,
  selectedLanguage,
  onLanguageChange,
  health,
  onOpenAuth,
  onInstantDemo,
  onOpenFreeLibrary,
  onOpenLeaderboard,
}) => {
  return (
    <div className="min-h-screen bg-white text-black flex flex-col">
      {/* Sticky Landing Navbar */}
      <header className="sticky top-0 z-30 border-b-2 border-black bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-black bg-orange-600 text-white shadow-[2px_2px_0px_0px_#000000]">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-black">Adhyay</span>
              <p className="text-[11px] font-semibold text-zinc-500">Sarvam AI · Resolution 04</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-extrabold text-zinc-700">
            <a href="#how-it-works" className="hover:text-black transition">
              How It Works
            </a>
            <a href="#worlds" className="hover:text-black transition">
              3D Book Worlds
            </a>
            <a href="#sarvam-stack" className="hover:text-black transition">
              Sarvam AI Stack
            </a>
            <button type="button" onClick={onOpenLeaderboard} className="hover:text-black transition">
              Leaderboard
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <label className="hidden sm:flex items-center gap-1.5 rounded-xl border-2 border-black bg-white px-2.5 py-1.5 text-xs font-bold">
              <Globe2 className="h-3.5 w-3.5 text-orange-600" />
              <select
                aria-label="Select Indian Language"
                value={selectedLanguage}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="bg-transparent font-bold text-black focus:outline-none cursor-pointer"
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native_name} ({lang.code})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-white px-3.5 py-1.5 text-xs font-extrabold text-black hover:bg-zinc-100 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>

            <button
              type="button"
              onClick={() => onInstantDemo()}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-orange-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_0px_#000000] hover:bg-orange-700 transition"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Play 3D Demo
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-black bg-orange-50 px-3.5 py-1 text-xs font-extrabold text-orange-800">
              <Sparkles className="h-3.5 w-3.5 text-orange-600" />
              Sarvam Year-End Hackathon · Track: Resolution 04 — Learn a New Skill
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-black leading-[1.05]">
              Turn Any Book Into a{' '}
              <span className="text-orange-600 underline decoration-4 underline-offset-4">Playable 3D</span>{' '}
              Voice World.
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
              Enter any book title, search 7 free open-access libraries, or upload a PDF.{' '}
              <strong className="text-black">Adhyay</strong> turns books into a{' '}
              <strong className="text-black">Clash of Clans–style 3D isometric strategy village</strong> with a{' '}
              <strong className="text-black">live Python/JS Code Console</strong>,{' '}
              <strong className="text-black">Voice Demon Interviews</strong>, and{' '}
              <strong className="text-black">11 Indian languages</strong> powered by Sarvam AI.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-black bg-black px-6 py-3.5 text-sm font-extrabold text-white shadow-[4px_4px_0px_0px_#EA580C] hover:bg-orange-600 transition"
              >
                Sign Up / Sign In &amp; Build Village
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onInstantDemo()}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-black bg-amber-300 px-6 py-3.5 text-sm font-extrabold text-black shadow-[4px_4px_0px_0px_#000000] hover:bg-amber-200 transition"
              >
                <Play className="h-4 w-4 fill-black text-black" />
                Enter Isometric Village Demo
              </button>

              <button
                type="button"
                onClick={onOpenFreeLibrary}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-black bg-sky-100 px-5 py-3.5 text-sm font-extrabold text-sky-950 hover:bg-sky-200 transition"
              >
                Search Free Books (7 Open Sources)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-bold text-zinc-600">
              <span className="flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    health?.sarvam_configured ? 'bg-green-500' : 'bg-amber-500'
                  }`}
                />
                {health?.sarvam_configured ? 'Sarvam AI Live Connected' : 'Backend Ready'}
              </span>
              <span>·</span>
              <span>11 Indian Languages + Hinglish</span>
              <span>·</span>
              <span>Python/JS Code Console &amp; Demon Interviews</span>
            </div>
          </div>

          {/* Right Preview Card: CoC Village Gameplay Loop */}
          <div className="lg:col-span-5 rounded-3xl border-2 border-black bg-zinc-50 p-6 shadow-[8px_8px_0px_0px_#000000] space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-300 pb-3">
              <span className="text-xs font-black uppercase tracking-wider text-black">
                Clash-Style 3D Learning Village
              </span>
              <span className="rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                ISOMETRIC R3F + SARVAM
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-3 rounded-2xl border-2 border-black bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 border border-black font-black text-amber-800">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">1. Collect Gold XP &amp; Upgrade Town Hall</h3>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Tap pulsing Collect Bubbles for 15s voice flashcards in Bulbul V4 &amp; level up your book landmarks.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border-2 border-black bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 border border-black font-black text-emerald-800">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">2. Run Code Live in Code Lab</h3>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Execute real Python 3 (Pyodide) &amp; JavaScript right inside the game and grade with Sarvam Prism.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border-2 border-black bg-white p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 border border-black font-black text-red-700">
                  <Mic className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">3. ATTACK! Interview With The Demon</h3>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Defend code, Socratic theses &amp; STEM derivations by voice (Saaras V4) for 1–3★ loot &amp; Clan War XP!
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pre-Seeded 3D Worlds */}
      <section id="worlds" className="border-y-2 border-black bg-zinc-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                1-Click Playable Worlds
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-black mt-1">
                Pre-Seeded 3D Book Adventures
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="text-xs font-extrabold text-black underline underline-offset-4 hover:text-orange-600"
            >
              Or upload any PDF / enter any book title after Sign In →
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {worlds.map((w) => (
              <div
                key={w.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-black bg-white p-6 shadow-[5px_5px_0px_0px_#000000]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: w.accent_hex }}
                    >
                      <Box className="h-3 w-3" />
                      {w.total_chapters} Floating 3D Islands
                    </span>
                    <span className="text-xs font-bold text-zinc-500">{w.author}</span>
                  </div>
                  <h3 className="text-2xl font-black text-black">{w.title}</h3>
                  <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{w.description}</p>
                </div>

                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onInstantDemo(w.id)}
                    className="inline-flex items-center gap-2 rounded-xl border-2 border-black bg-black px-4 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Play {w.title} in 3D
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 Sarvam AI Products */}
      <section id="sarvam-stack" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-600">
            <Cpu className="h-3.5 w-3.5" /> Genuine Multi-Product Depth
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-black mt-1">
            7 Sarvam AI Products Powering Every World
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SARVAM_PRODUCTS.map((p) => (
            <div
              key={p.name}
              className="rounded-2xl border-2 border-black bg-white p-4 shadow-[3px_3px_0px_0px_#000000]"
            >
              <span className="inline-block rounded-md border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-700">
                {p.tag}
              </span>
              <h3 className="mt-2 text-base font-black text-black">{p.name}</h3>
              <p className="mt-1 text-xs text-zinc-600 leading-relaxed">{p.desc}</p>
            </div>
          ))}

          <div className="rounded-2xl border-2 border-black bg-orange-600 p-4 text-white shadow-[3px_3px_0px_0px_#000000] flex flex-col justify-between">
            <div>
              <Trophy className="h-6 w-6 mb-2" />
              <h3 className="text-base font-black">Global Leaderboard</h3>
              <p className="mt-1 text-xs text-orange-50 leading-relaxed">
                Climb the ranks by XP, islands conquered, books completed, and accuracy streaks.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="mt-3 w-full rounded-xl border-2 border-black bg-white py-2 text-xs font-extrabold text-black hover:bg-zinc-100"
            >
              View Live Ranks
            </button>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t-2 border-black bg-zinc-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-black flex items-center gap-2">
              <Swords className="h-5 w-5 text-orange-600" />
              Ready to Turn Your Next Book Into a 3D Adventure?
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              Sign in to save your XP and streaks permanently, or launch the 1-click judge demo.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl border-2 border-black bg-white px-4 py-2 text-xs font-extrabold hover:bg-zinc-100"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onInstantDemo()}
              className="rounded-xl border-2 border-black bg-orange-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-orange-700"
            >
              Enter 3D World Now
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
