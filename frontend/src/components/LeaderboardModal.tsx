import React from 'react';
import { BookCheck, Flame, Medal, RefreshCw, Trophy, X, Zap } from 'lucide-react';
import type { LeaderboardEntry } from '../types';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  currentUsername: string;
  loading: boolean;
  onRefresh: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  currentUsername,
  loading,
  onRefresh,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-3xl border-2 border-black bg-white p-6 shadow-[10px_10px_0px_0px_#000000]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-black text-black flex items-center gap-2">
              <Trophy className="h-6 w-6 text-orange-600" />
              GranthVerse 3D Global Leaderboard
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              Ranked by Total XP, Chapters Conquered, Books Completed, and Best Streak
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-white px-3 py-1.5 text-xs font-bold hover:bg-zinc-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-300 p-1.5 text-zinc-600 hover:border-black hover:text-black"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[420px] overflow-y-auto rounded-2xl border-2 border-black">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-zinc-50 border-b-2 border-black text-[11px] font-extrabold uppercase tracking-wider text-zinc-600">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Traveler</th>
                <th className="px-4 py-3">Lang</th>
                <th className="px-4 py-3 text-right">Books</th>
                <th className="px-4 py-3 text-right">Islands</th>
                <th className="px-4 py-3 text-right">Streak</th>
                <th className="px-4 py-3 text-right">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-sm">
              {entries.map((entry) => {
                const isMe = entry.username === currentUsername;
                return (
                  <tr key={entry.username} className={isMe ? 'bg-orange-50/80 font-bold' : 'hover:bg-zinc-50'}>
                    <td className="px-4 py-3 font-black">
                      {entry.rank <= 3 ? (
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border border-black text-xs ${
                            entry.rank === 1
                              ? 'bg-amber-300'
                              : entry.rank === 2
                              ? 'bg-zinc-200'
                              : 'bg-orange-200'
                          }`}
                        >
                          <Medal className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="text-zinc-500">#{entry.rank}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-extrabold text-black">{entry.username}</span>
                      {isMe && (
                        <span className="ml-2 rounded-full bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-zinc-600">{entry.preferred_language}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 font-bold text-green-700">
                        <BookCheck className="h-3.5 w-3.5" />
                        {entry.books_completed}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{entry.chapters_conquered}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                        <Flame className="h-3.5 w-3.5 fill-amber-500" />
                        {entry.best_streak}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 font-black text-orange-600">
                        <Zap className="h-3.5 w-3.5 fill-orange-500" />
                        {entry.total_xp}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
