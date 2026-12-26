import React, { useState } from 'react';
import { ArrowLeft, Box, Eye, EyeOff, Globe2, Loader2, LogIn, Play, UserPlus } from 'lucide-react';
import { api } from '../api';
import type { LanguageOption, UserProfile } from '../types';

interface AuthPageProps {
  initialTab?: 'login' | 'register';
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  onAuthenticated: (user: UserProfile) => void;
  onGuestDemo: () => Promise<void>;
  onBackToLanding: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialTab = 'login',
  languages,
  selectedLanguage,
  onLanguageChange,
  onAuthenticated,
  onGuestDemo,
  onBackToLanding,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (cleanUser.length < 2) {
      setError('Username must be at least 2 characters.');
      return;
    }
    if (tab === 'register' && password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const user =
        tab === 'register'
          ? await api.register(cleanUser, password, selectedLanguage)
          : await api.login(cleanUser, password);
      onAuthenticated(user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setLoading(true);
    try {
      await onGuestDemo();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start guest demo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-black flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBackToLanding}
          className="mb-5 inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-700 hover:border-black hover:text-black transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </button>

        <div className="rounded-3xl border-2 border-black bg-white p-6 sm:p-8 shadow-[8px_8px_0px_0px_#000000]">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-black bg-orange-600 text-white shadow-[2px_2px_0px_0px_#000000]">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-black">GranthVerse 3D</h1>
              <p className="text-xs font-medium text-zinc-500">Save your XP, streaks &amp; 3D book worlds</p>
            </div>
          </div>

          {/* Login / Register Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-black bg-zinc-100 p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                tab === 'login' ? 'bg-black text-white' : 'text-zinc-600 hover:text-black'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                tab === 'register' ? 'bg-black text-white' : 'text-zinc-600 hover:text-black'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                Traveler Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., Rahul_AI"
                minLength={2}
                maxLength={40}
                required
                className="w-full rounded-xl border-2 border-black bg-white px-3.5 py-2.5 text-sm font-semibold focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'register' ? 'At least 4 characters' : 'Enter your password'}
                  required
                  className="w-full rounded-xl border-2 border-black bg-white px-3.5 py-2.5 pr-10 text-sm font-semibold focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-black"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {tab === 'register' && (
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Preferred Indian Language
                </label>
                <div className="flex items-center gap-2 rounded-xl border-2 border-black bg-white px-3 py-2">
                  <Globe2 className="h-4 w-4 text-orange-600 shrink-0" />
                  <select
                    value={selectedLanguage}
                    onChange={(e) => onLanguageChange(e.target.value)}
                    className="w-full bg-transparent text-sm font-bold focus:outline-none cursor-pointer"
                  >
                    {languages.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.native_name} ({lang.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border-2 border-red-600 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-orange-600 py-3 text-sm font-extrabold text-white shadow-[3px_3px_0px_0px_#000000] hover:bg-orange-700 disabled:opacity-50 transition"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {tab === 'register' ? 'Create Account & Enter 3D World' : 'Sign In & Enter 3D World'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-2 text-[11px] font-bold text-zinc-400">
            <div className="h-[1px] flex-1 bg-zinc-300" />
            OR FOR HACKATHON JUDGES
            <div className="h-[1px] flex-1 bg-zinc-300" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGuest()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-zinc-100 py-2.5 text-xs font-extrabold text-black hover:bg-zinc-200 transition"
          >
            <Play className="h-3.5 w-3.5 fill-orange-600 text-orange-600" />
            Instant Judge / Guest Entry (No Password)
          </button>
        </div>
      </div>
    </div>
  );
};
