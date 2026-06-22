'use client';

import { useState } from 'react';
import type { AppSettings } from '@/lib/types';

interface Props {
  settings: AppSettings;
  onSave: (s: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onSave, onClose }: Props) {
  const [form, setForm] = useState<AppSettings>({ ...settings });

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
