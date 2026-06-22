'use client';

import { useState, useEffect } from 'react';
import { db } from '@/lib/db';
import { SrsEngine } from '@/lib/srs';
import type { DailyStats } from '@/lib/types';

export function DashboardTab() {
  const [stats, setStats] = useState<{
    totalCards: number;
    totalReviews: number;
    dueToday: number;
    newToday: number;
    streak: number;
    weeklyStats: DailyStats[];
    jlptDistribution: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    const cards = await db.cards.toArray();
    const srsStates = await db.srsStates.toArray();
    const allStats = await db.dailyStats.toArray();

    // Today's stats
    const today = new Date().toISOString().split('T')[0];
    const todayStats = allStats.find(s => s.date === today);

    // Due today
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dueToday = srsStates.filter(s => new Date(s.nextReview) <= todayStart).length;

    // New cards (no SRS state)
    const reviewedIds = new Set(srsStates.map(s => s.cardId));
    const newCards = cards.filter(c => !reviewedIds.has(c.id)).length;

    // Weekly stats (last 7 days)
    const weeklyStats: DailyStats[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const stat = allStats.find(s => s.date === dateStr);
      weeklyStats.push(stat || { date: dateStr, newCardsLearned: 0, reviewsCompleted: 0, reviewsCorrect: 0, totalTimeSeconds: 0 });
    }

    // Streak (consecutive days with reviews)
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const stat = allStats.find(s => s.date === dateStr);
      if (stat && stat.reviewsCompleted > 0) {
        streak++;
      } else if (i > 0) {
        break; // break on first gap (allow today to be empty)
      }
    }

    // JLPT distribution
    const jlptDist: Record<string, number> = {};
    for (const card of cards) {
      const level = card.jlptLevel || 'Unknown';
      jlptDist[level] = (jlptDist[level] || 0) + 1;
    }

    setStats({
      totalCards: cards.length,
      totalReviews: srsStates.reduce((sum, s) => sum + s.totalReviews, 0),
      dueToday,
      newToday: newCards,
      streak,
      weeklyStats,
      jlptDistribution: jlptDist,
    });
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin text-4xl">🐰</div>
      </div>
    );
  }

  const maxWeeklyReviews = Math.max(1, ...stats.weeklyStats.map(s => s.reviewsCompleted));

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6">
      {/* Big numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon="📚" label="Total Cards" value={stats.totalCards} />
        <StatCard icon="🔄" label="Reviews" value={stats.totalReviews} />
        <StatCard icon="📅" label="Due Today" value={stats.dueToday} highlight={stats.dueToday > 0} />
        <StatCard icon="🆕" label="New" value={stats.newToday} />
      </div>

      {/* Streak */}
      <div className="bg-white rounded-2xl border-2 border-[#FFE4C4] p-4 text-center">
        <div className="text-4xl mb-1">{stats.streak > 0 ? '🔥' : '🐰'}</div>
        <div className="text-2xl font-bold text-[#8B4513]">{stats.streak} day{stats.streak !== 1 ? 's' : ''}</div>
        <div className="text-sm text-[#A0522D]">streak</div>
      </div>

      {/* Weekly chart */}
      <div className="bg-white rounded-2xl border-2 border-[#FFE4C4] p-4">
        <h3 className="text-sm font-semibold text-[#A0522D] mb-3">This Week</h3>
        <div className="flex items-end gap-1 h-32">
          {stats.weeklyStats.map((day, i) => {
            const dayName = new Date(day.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });
            const height = maxWeeklyReviews > 0
              ? (day.reviewsCompleted / maxWeeklyReviews) * 100
              : 0;
            const isToday = day.date === new Date().toISOString().split('T')[0];

            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-xs font-bold text-[#8B4513]">{day.reviewsCompleted}</span>
                <div className="w-full flex-1 flex flex-col justify-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      isToday ? 'bg-[#FF8C00]' : 'bg-[#FFB347]'
                    }`}
                    style={{ height: `${Math.max(height, 2)}%` }}
                  />
                </div>
                <span className={`text-xs ${isToday ? 'font-bold text-[#FF8C00]' : 'text-[#A0522D]'}`}>
                  {dayName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* JLPT distribution */}
      {Object.keys(stats.jlptDistribution).length > 0 && (
        <div className="bg-white rounded-2xl border-2 border-[#FFE4C4] p-4">
          <h3 className="text-sm font-semibold text-[#A0522D] mb-3">JLPT Distribution</h3>
          <div className="space-y-2">
            {['N5', 'N4', 'N3', 'N2', 'N1', 'Unknown'].map(level => {
              const count = stats.jlptDistribution[level] || 0;
              if (count === 0 && level !== 'Unknown') return null;
              const pct = stats.totalCards > 0 ? (count / stats.totalCards) * 100 : 0;
              const colors: Record<string, string> = {
                N5: 'bg-green-400',
                N4: 'bg-blue-400',
                N3: 'bg-yellow-400',
                N2: 'bg-orange-400',
                N1: 'bg-red-400',
                Unknown: 'bg-gray-300',
              };
              return (
                <div key={level} className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#4A3728] w-16">{level}</span>
                  <div className="flex-1 h-4 bg-[#FFF0DC] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${colors[level] || 'bg-gray-300'} rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#A0522D] w-8 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <button
        onClick={loadStats}
        className="w-full py-2 text-sm text-[#A0522D] hover:text-[#8B4513] transition-colors"
      >
        🔄 Refresh
      </button>
    </div>
  );
}

function StatCard({ icon, label, value, highlight }: {
  icon: string;
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className={`bg-white rounded-2xl border-2 p-3 text-center ${
      highlight ? 'border-[#FF8C00] shadow-md' : 'border-[#FFE4C4]'
    }`}>
      <div className="text-2xl mb-1">{icon}</div>
      <div className={`text-xl font-bold ${highlight ? 'text-[#FF8C00]' : 'text-[#8B4513]'}`}>
        {value}
      </div>
      <div className="text-xs text-[#A0522D]">{label}</div>
    </div>
  );
}
