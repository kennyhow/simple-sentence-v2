'use client';

import { useState, useRef } from 'react';
import type { AppSettings } from '@/lib/types';
import { db } from '@/lib/db';

interface Props {
  settings: AppSettings;
  onSave: (s: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onSave, onClose }: Props) {
  const [form, setForm] = useState<AppSettings>({ ...settings });
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    const cards = await db.cards.toArray();
    const srsStates = await db.srsStates.toArray();
    const dailyStats = await db.dailyStats.toArray();
    const settingsData = await db.settings.toArray();

    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      cards,
      srsStates,
      dailyStats,
      settings: settingsData,
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `simple-sentence-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus(null);

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data.version || !data.cards || !data.srsStates) {
        setImportStatus('❌ Invalid backup file');
        return;
      }

      // Clear existing data and import
      await db.cards.clear();
      await db.srsStates.clear();
      await db.dailyStats.clear();

      await db.cards.bulkPut(data.cards);
      await db.srsStates.bulkPut(data.srsStates);
      if (data.dailyStats) await db.dailyStats.bulkPut(data.dailyStats);

      setImportStatus(`✅ Imported ${data.cards.length} cards, ${data.srsStates.length} SRS states`);
    } catch {
      setImportStatus('❌ Failed to parse backup file');
    }

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl border-2 border-[#FFB347] shadow-2xl max-w-md w-full max-h-[90vh] overflow-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#8B4513]">⚙️ Settings</h2>
            <button onClick={onClose} className="text-[#A0522D] hover:text-[#8B4513] text-xl">✕</button>
          </div>

          {/* LLM Settings */}
          <fieldset className="space-y-3 border-2 border-[#FFE4C4] rounded-xl p-4">
            <legend className="text-sm font-semibold text-[#A0522D] px-2">🤖 LLM API</legend>

            <div>
              <label className="text-xs text-[#A0522D] font-medium">API URL</label>
              <input
                type="text"
                value={form.llm.apiUrl}
                onChange={e => setForm(f => ({ ...f, llm: { ...f.llm, apiUrl: e.target.value } }))}
                placeholder="https://api.openai.com/v1/chat/completions"
                className="w-full px-3 py-2 rounded-lg border border-[#FFDAB9] text-sm text-[#4A3728] focus:outline-none focus:border-[#FF8C00]"
              />
            </div>

            <div>
              <label className="text-xs text-[#A0522D] font-medium">API Key</label>
              <input
                type="password"
                value={form.llm.apiKey}
                onChange={e => setForm(f => ({ ...f, llm: { ...f.llm, apiKey: e.target.value } }))}
                placeholder="sk-..."
                className="w-full px-3 py-2 rounded-lg border border-[#FFDAB9] text-sm text-[#4A3728] focus:outline-none focus:border-[#FF8C00]"
              />
            </div>

            <div>
              <label className="text-xs text-[#A0522D] font-medium">Model</label>
              <input
                type="text"
                value={form.llm.model}
                onChange={e => setForm(f => ({ ...f, llm: { ...f.llm, model: e.target.value } }))}
                placeholder="deepseek-chat"
                className="w-full px-3 py-2 rounded-lg border border-[#FFDAB9] text-sm text-[#4A3728] focus:outline-none focus:border-[#FF8C00]"
              />
            </div>
          </fieldset>

          {/* SRS Settings */}
          <fieldset className="space-y-3 border-2 border-[#FFE4C4] rounded-xl p-4">
            <legend className="text-sm font-semibold text-[#A0522D] px-2">📝 SRS Limits</legend>

            <div className="flex gap-4">
              <div className="flex-1">
                <label className="text-xs text-[#A0522D] font-medium">New cards/day</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={form.dailyNewCards}
                  onChange={e => setForm(f => ({ ...f, dailyNewCards: parseInt(e.target.value) || 10 }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#FFDAB9] text-sm text-[#4A3728] focus:outline-none focus:border-[#FF8C00]"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-[#A0522D] font-medium">Max reviews/day</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={form.maxReviewsPerDay}
                  onChange={e => setForm(f => ({ ...f, maxReviewsPerDay: parseInt(e.target.value) || 50 }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#FFDAB9] text-sm text-[#4A3728] focus:outline-none focus:border-[#FF8C00]"
                />
              </div>
            </div>
          </fieldset>

          {/* Export / Import */}
          <fieldset className="space-y-3 border-2 border-[#FFE4C4] rounded-xl p-4">
            <legend className="text-sm font-semibold text-[#A0522D] px-2">💾 Backup</legend>
            <p className="text-xs text-[#A0522D]">Transfer your cards and SRS progress between devices.</p>

            <div className="flex gap-2">
              <button
                onClick={handleExport}
                className="flex-1 py-2 bg-[#FFE4C4] text-[#8B4513] rounded-lg font-medium text-sm hover:bg-[#FFDAB9] transition-colors"
              >
                📤 Export
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 py-2 bg-[#FFE4C4] text-[#8B4513] rounded-lg font-medium text-sm hover:bg-[#FFDAB9] transition-colors"
              >
                📥 Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </div>

            {importStatus && (
              <p className={`text-xs font-medium ${importStatus.startsWith('✅') ? 'text-green-600' : 'text-red-600'}`}>
                {importStatus}
              </p>
            )}
          </fieldset>

          {/* Save */}
          <button
            onClick={() => onSave(form)}
            className="w-full py-3 bg-[#FF8C00] text-white rounded-xl font-bold hover:bg-[#E07800] transition-colors"
          >
            💾 Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
