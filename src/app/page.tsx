'use client';

import { useState, useEffect, useCallback } from 'react';
import { db, getSettings, saveSettings } from '@/lib/db';
import type { AppSettings } from '@/lib/types';
import { BunnyMascot } from '@/components/BunnyMascot';
import { LookupTab } from '@/components/LookupTab';
import { ReviewTab } from '@/components/ReviewTab';
import { MineTab } from '@/components/MineTab';
import { DashboardTab } from '@/components/DashboardTab';
import { SettingsModal } from '@/components/SettingsModal';

type Tab = 'lookup' | 'review' | 'mine' | 'dashboard';

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('lookup');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [carrots, setCarrots] = useState(0);
  const [bunnyState, setBunnyState] = useState<'idle' | 'hop' | 'eat' | 'celebrate' | 'sleep'>('idle');
  const [bunnyMessage, setBunnyMessage] = useState<string | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
    // Load carrot count
    const saved = localStorage.getItem('carrots');
    if (saved) setCarrots(parseInt(saved, 10));
  }, []);

  const addCarrot = useCallback(() => {
    setCarrots(c => {
      const next = c + 1;
      localStorage.setItem('carrots', String(next));
      return next;
    });
    setBunnyState('eat');
    setBunnyMessage('もぐもぐ！🥕');
    setTimeout(() => {
      setBunnyState('idle');
      setBunnyMessage(null);
    }, 2000);
  }, []);

  const celebrate = useCallback((msg?: string) => {
    setBunnyState('celebrate');
    setBunnyMessage(msg || 'やった！🎉');
    setTimeout(() => {
      setBunnyState('idle');
      setBunnyMessage(null);
    }, 3000);
  }, []);

  const handleSaveSettings = useCallback(async (s: AppSettings) => {
    await saveSettings(s);
    setSettings(s);
    setShowSettings(false);
  }, []);

  if (!settings) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF8F0]">
        <div className="text-4xl animate-bounce">🐰</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8F0] flex flex-col">
      {/* Header */}
      <header className="bg-[#FFE4C4] border-b-4 border-[#FFB347] px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <BunnyMascot state={bunnyState} message={bunnyMessage} size={40} />
          <div>
            <h1 className="text-xl font-bold text-[#8B4513]">Simple Sentence</h1>
            <p className="text-xs text-[#A0522D]">JP vocab mining, made frictionless 🐰</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-[#FFF8F0] rounded-full px-3 py-1 border-2 border-[#FFB347]">
            <span className="text-lg">🥕</span>
            <span className="font-bold text-[#8B4513]">{carrots}</span>
          </div>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-full hover:bg-[#FFDAB9] transition-colors"
            title="Settings"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* Tab bar */}
      <nav className="bg-[#FFF0DC] border-b-2 border-[#FFDAB9] flex">
        {([
          ['lookup', '🔍', 'Lookup'],
          ['review', '📝', 'Review'],
          ['mine', '⛏️', 'Mine'],
          ['dashboard', '📊', 'Stats'],
        ] as [Tab, string, string][]).map(([tab, icon, label]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 flex items-center justify-center gap-1.5 text-sm font-medium transition-all ${
              activeTab === tab
                ? 'bg-white text-[#8B4513] border-b-2 border-[#FF8C00] -mb-[2px]'
                : 'text-[#A0522D] hover:bg-[#FFE4C4]'
            }`}
          >
            <span>{icon}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </nav>

      {/* Content */}
      <main className="flex-1 overflow-auto">
        {activeTab === 'lookup' && (
          <LookupTab settings={settings} onCardMined={addCarrot} onCelebrate={celebrate} />
        )}
        {activeTab === 'review' && (
          <ReviewTab settings={settings} onCorrect={celebrate} onCarrot={addCarrot} />
        )}
        {activeTab === 'mine' && (
          <MineTab settings={settings} onCardMined={addCarrot} onCelebrate={celebrate} />
        )}
        {activeTab === 'dashboard' && (
          <DashboardTab />
        )}
      </main>

      {/* Settings modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
