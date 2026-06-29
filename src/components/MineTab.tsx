'use client';

import { useState, useCallback } from 'react';
import type { AppSettings } from '@/lib/types';
import { db } from '@/lib/db';
import { v4 as uuid } from 'uuid';

interface Props {
  settings: AppSettings;
  onCardMined: () => void;
  onCelebrate: (msg?: string) => void;
}

interface ExtractedWord {
  word: string;
  reading: string;
  meaning: string;
  selected: boolean;
}

export function MineTab({ settings, onCardMined, onCelebrate }: Props) {
  const [text, setText] = useState('');
  const [words, setWords] = useState<ExtractedWord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mined, setMined] = useState(false);

  const handleExtract = useCallback(async () => {
    if (!text.trim()) return;
    if (!settings.llm.apiUrl || !settings.llm.apiKey) {
      setError('Please configure LLM API in Settings first.');
      return;
    }

    setLoading(true);
    setError(null);
    setMined(false);

    try {
      const res = await fetch('/api/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'paste-extract',
          text: text.trim(),
          apiUrl: settings.llm.apiUrl,
          apiKey: settings.llm.apiKey,
          model: settings.llm.model,
        }),
      });

      const data = await res.json();
      if (data.error) {
        setError(data.error);
        return;
      }

      const extracted: ExtractedWord[] = (data.words || []).map((w: ExtractedWord) => ({
        ...w,
        selected: true,
      }));
      setWords(extracted);
    } catch (err: any) {
      setError(err.message || 'Failed to extract words');
    } finally {
      setLoading(false);
    }
  }, [text, settings]);

  const toggleWord = useCallback((index: number) => {
    setWords(prev => prev.map((w, i) => i === index ? { ...w, selected: !w.selected } : w));
  }, []);

  const handleMineAll = useCallback(async () => {
    const selected = words.filter(w => w.selected);
    if (selected.length === 0) return;

    const now = new Date().toISOString();
    const cards = selected.map(w => ({
      id: uuid(),
      word: w.word,
      reading: w.reading,
      sentence: '',
      sentenceReading: '',
      sentenceTranslation: '',
      meaning: w.meaning,
      partOfSpeech: '',
      rotationLevel: 1,
      createdAt: now,
    }));

    await db.cards.bulkPut(cards);
    onCardMined();
    onCelebrate(`Mined ${cards.length} words! 🎉`);
    setMined(true);
  }, [words, onCardMined, onCelebrate]);

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="text-center mb-2">
        <p className="text-sm text-[#A0522D]">
          Paste Japanese text and extract words to mine in bulk ⛏️
        </p>
      </div>

      {/* Text input */}
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Paste Japanese text here...&#10;&#10;e.g. 毎日朝ごはんを食べる。今日は天気がいいですね。"
        className="w-full h-32 px-4 py-3 rounded-xl border-2 border-[#FFB347] bg-white text-[#4A3728] placeholder-[#C4A882] focus:outline-none focus:border-[#FF8C00] resize-none"
      />

      <button
        onClick={handleExtract}
        disabled={loading || !text.trim() || !settings.llm.apiUrl}
        title={!settings.llm.apiUrl ? 'Configure LLM API in Settings first' : 'Extract words from text'}
        className={`w-full py-3 rounded-xl font-bold transition-colors ${
          settings.llm.apiUrl
            ? 'bg-[#FF8C00] text-white hover:bg-[#E07800]'
            : 'bg-gray-100 text-gray-400 cursor-not-allowed'
        }`}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="animate-spin">🐰</span> Extracting...
          </span>
        ) : (
          '🔍 Extract Words'
        )}
      </button>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Extracted words */}
      {words.length > 0 && !mined && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#A0522D]">
              {words.length} words found
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => setWords(prev => prev.map(w => ({ ...w, selected: true })))}
                className="text-xs px-2 py-1 text-[#8B4513] hover:underline"
              >
                Select all
              </button>
              <button
                onClick={() => setWords(prev => prev.map(w => ({ ...w, selected: false })))}
                className="text-xs px-2 py-1 text-[#8B4513] hover:underline"
              >
                Deselect all
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            {words.map((w, i) => (
              <button
                key={i}
                onClick={() => toggleWord(i)}
                className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                  w.selected
                    ? 'bg-white border-[#FF8C00] shadow-sm'
                    : 'bg-[#FFF8F0] border-[#FFE4C4] opacity-60'
                }`}
              >
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                  w.selected ? 'bg-[#FF8C00] border-[#FF8C00]' : 'border-[#C4A882]'
                }`}>
                  {w.selected && <span className="text-white text-xs">✓</span>}
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold text-[#4A3728]">{w.word}</span>
                    <span className="text-xs text-[#A0522D]">{w.reading}</span>
                  </div>
                  <p className="text-sm text-[#6B5B4F] truncate">{w.meaning}</p>
                </div>
              </button>
            ))}
          </div>

          <button
            onClick={handleMineAll}
            disabled={!words.some(w => w.selected)}
            className="w-full py-3 bg-[#FF8C00] text-white rounded-xl font-bold text-lg hover:bg-[#E07800] disabled:opacity-50 transition-colors shadow-md"
          >
            ⛏️ Mine {words.filter(w => w.selected).length} Words!
          </button>
        </div>
      )}

      {mined && (
        <div className="text-center py-8">
          <div className="text-6xl mb-4">🎉</div>
          <p className="text-lg font-bold text-[#8B4513]">Words mined!</p>
          <p className="text-sm text-[#A0522D] mb-4">They&apos;re now in your review queue.</p>
          <button
            onClick={() => {
              setText('');
              setWords([]);
              setMined(false);
            }}
            className="px-6 py-2 bg-[#FFE4C4] text-[#8B4513] rounded-xl font-medium hover:bg-[#FFDAB9] transition-colors"
          >
            Mine more text
          </button>
        </div>
      )}
    </div>
  );
}
