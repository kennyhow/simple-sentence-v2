'use client';

import { useState, useCallback } from 'react';
import type { AppSettings, DictEntry, CandidateWord, CardVariation } from '@/lib/types';
import { searchDict } from '@/lib/dict';
import { db } from '@/lib/db';
import { v4 as uuid } from 'uuid';

interface Props {
  settings: AppSettings;
  onCardMined: () => void;
  onCelebrate: (msg?: string) => void;
}

type Step = 'search' | 'llm-enrich' | 'variations' | 'done';

export function LookupTab({ settings, onCardMined, onCelebrate }: Props) {
  const [query, setQuery] = useState('');
  const [step, setStep] = useState<Step>('search');
  const [dictResults, setDictResults] = useState<DictEntry[]>([]);
  const [llmCandidates, setLlmCandidates] = useState<CandidateWord[]>([]);
  const [variations, setVariations] = useState<CardVariation[]>([]);
  const [selectedVariation, setSelectedVariation] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedWord, setSelectedWord] = useState<CandidateWord | null>(null);
  const [selectedUsages, setSelectedUsages] = useState<number[]>([]);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setError(null);
    setStep('search');

    // Always search the static dictionary first
    const results = await searchDict(query.trim());
    setDictResults(results);

    if (results.length > 0) {
      // Convert dict results to a simple display format
      setStep('search');
    }
  }, [query]);

  const handleLlmEnrich = useCallback(async () => {
    if (!settings.llm.apiUrl || !settings.llm.apiKey) {
      setError('Please configure LLM API in Settings first.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lookup',
          query: query.trim(),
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

      setLlmCandidates(data.candidates || []);
      setStep('llm-enrich');
    } catch (err: any) {
      setError(err.message || 'Failed to call LLM');
    } finally {
      setLoading(false);
    }
  }, [query, settings]);

  const handleGenerateVariations = useCallback(async (word: CandidateWord) => {
    if (!settings.llm.apiUrl || !settings.llm.apiKey) {
      setError('Please configure LLM API in Settings first.');
      return;
    }

    // Select first usage by default
    const usages = word.usages.map((_, i) => i);
    setSelectedWord(word);
    setSelectedUsages(usages);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate-card',
          word: { word: word.word, reading: word.reading },
          usages: usages.map(i => word.usages[i]),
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

      setVariations(data.variations || []);
      setSelectedVariation(0);
      setStep('variations');
    } catch (err: any) {
      setError(err.message || 'Failed to generate variations');
    } finally {
      setLoading(false);
    }
  }, [settings]);

  /** Mine directly from a dictionary entry — skips LLM lookup, goes straight to card generation. */
  const handleMineFromDict = useCallback(async (entry: DictEntry) => {
    if (!settings.llm.apiUrl || !settings.llm.apiKey) {
      setError('Please configure LLM API in Settings first.');
      return;
    }

    // Build a synthetic candidate from the dict entry
    const word: CandidateWord = {
      word: entry.word,
      reading: entry.reading,
      jlptLevel: entry.jlptLevel,
      usages: entry.meanings.map((m, i) => ({
        meaning: m,
        partOfSpeech: entry.partsOfSpeech[i] || entry.partsOfSpeech[0] || '',
      })),
    };

    setSelectedWord(word);
    setSelectedUsages(word.usages.map((_, i) => i));
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate-card',
          word: { word: word.word, reading: word.reading },
          usages: word.usages,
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

      setVariations(data.variations || []);
      setSelectedVariation(0);
      setStep('variations');
    } catch (err: any) {
      setError(err.message || 'Failed to generate variations');
    } finally {
      setLoading(false);
    }
  }, [settings]);

  const handleMineCard = useCallback(async () => {
    const v = variations[selectedVariation];
    if (!v || !selectedWord) return;

    const card = {
      id: uuid(),
      word: selectedWord.word,
      reading: selectedWord.reading,
      sentence: v.sentence,
      sentenceReading: v.sentenceReading,
      sentenceTranslation: v.sentenceTranslation,
      meaning: v.meaning,
      partOfSpeech: v.partOfSpeech,
      jlptLevel: selectedWord.jlptLevel,
      nuance: v.nuance,
      notes: v.notes,
      rotationLevel: 1,
      createdAt: new Date().toISOString(),
    };

    await db.cards.put(card);
    onCardMined();
    onCelebrate(`Mined: ${selectedWord.word}! 🎉`);
    setStep('done');
  }, [variations, selectedVariation, selectedWord, onCardMined, onCelebrate]);

  /** Quick-add a card from dictionary data only — no LLM needed. */
  const handleQuickAdd = useCallback(async (entry: DictEntry) => {
    const card = {
      id: uuid(),
      word: entry.word,
      reading: entry.reading,
      sentence: '',
      sentenceReading: '',
      sentenceTranslation: '',
      meaning: entry.meanings.join(' / '),
      partOfSpeech: entry.partsOfSpeech.join(', '),
      jlptLevel: entry.jlptLevel,
      rotationLevel: 1,
      createdAt: new Date().toISOString(),
    };

    await db.cards.put(card);
    onCardMined();
    onCelebrate(`Mined: ${entry.word}! 🎉`);
    setStep('done');
  }, [onCardMined, onCelebrate]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      {/* Search bar */}
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Word or kana (e.g. 食べる or たべる)"
          className="flex-1 px-4 py-3 rounded-xl border-2 border-[#FFB347] bg-white text-lg focus:outline-none focus:border-[#FF8C00] text-[#4A3728] placeholder-[#C4A882]"
          autoFocus
        />
        <button
          onClick={handleSearch}
          disabled={loading || !query.trim()}
          className="px-6 py-3 bg-[#FF8C00] text-white rounded-xl font-bold hover:bg-[#E07800] disabled:opacity-50 transition-colors"
        >
          🔍
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-8 gap-3">
          <div className="animate-spin text-2xl">🐰</div>
          <span className="text-[#A0522D]">Thinking...</span>
        </div>
      )}

      {/* Dictionary results */}
      {step === 'search' && dictResults.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#A0522D]">
              Dictionary results ({dictResults.length})
            </h2>
            <button
              onClick={handleLlmEnrich}
              disabled={loading || !settings.llm.apiUrl}
              title={!settings.llm.apiUrl ? 'Configure LLM API in Settings first' : 'Get richer results from LLM'}
              className={`text-xs px-3 py-1.5 rounded-full transition-colors font-medium ${
                settings.llm.apiUrl
                  ? 'bg-[#FFE4C4] text-[#8B4513] hover:bg-[#FFDAB9]'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              ✨ Enrich with LLM
            </button>
          </div>

          {dictResults.map((entry, i) => (
            <div key={i} className="bg-white rounded-xl p-4 border-2 border-[#FFE4C4] shadow-sm">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-xl font-bold text-[#4A3728]">{entry.word}</span>
                <span className="text-sm text-[#A0522D]">{entry.reading}</span>
                {entry.jlptLevel && (
                  <span className="text-xs px-1.5 py-0.5 bg-[#FFE4C4] text-[#8B4513] rounded font-medium">
                    {entry.jlptLevel}
                  </span>
                )}
              </div>
              <p className="text-sm text-[#6B5B4F]">{entry.meanings.join('; ')}</p>
              {entry.partsOfSpeech.length > 0 && (
                <p className="text-xs text-[#A0522D] mt-1">{entry.partsOfSpeech.join(', ')}</p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => handleQuickAdd(entry)}
                  disabled={loading}
                  className="flex-1 py-1.5 bg-[#FFE4C4] text-[#8B4513] rounded-lg font-medium text-sm hover:bg-[#FFDAB9] disabled:opacity-50 transition-colors"
                >
                  ⚡ Quick Add
                </button>
                <button
                  onClick={() => handleMineFromDict(entry)}
                  disabled={loading || !settings.llm.apiUrl}
                  title={!settings.llm.apiUrl ? 'Configure LLM API in Settings first' : 'Generate card variations with LLM'}
                  className={`flex-1 py-1.5 rounded-lg font-medium text-sm transition-colors ${
                    settings.llm.apiUrl
                      ? 'bg-[#FF8C00] text-white hover:bg-[#E07800]'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  ⛏️ Mine with LLM
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No results */}
      {step === 'search' && dictResults.length === 0 && query && !loading && (
        <div className="text-center py-8 text-[#A0522D]">
          <div className="text-4xl mb-2">🔍</div>
          <p>No dictionary results for &quot;{query}&quot;</p>
          <button
            onClick={handleLlmEnrich}
            disabled={!settings.llm.apiUrl}
            title={!settings.llm.apiUrl ? 'Configure LLM API in Settings first' : 'Ask LLM to look up this word'}
            className={`mt-3 px-4 py-2 rounded-xl font-medium transition-colors ${
              settings.llm.apiUrl
                ? 'bg-[#FF8C00] text-white hover:bg-[#E07800]'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            Try LLM lookup
          </button>
        </div>
      )}

      {/* LLM candidates */}
      {step === 'llm-enrich' && llmCandidates.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-[#A0522D]">
            LLM results ({llmCandidates.length})
          </h2>

          {llmCandidates.map((candidate, i) => (
            <div key={i} className="bg-white rounded-xl p-4 border-2 border-[#DDA0DD] shadow-sm">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-xl font-bold text-[#4A3728]">{candidate.word}</span>
                <span className="text-sm text-[#A0522D]">{candidate.reading}</span>
                {candidate.jlptLevel && (
                  <span className="text-xs px-1.5 py-0.5 bg-[#E8DAEF] text-[#6C3483] rounded font-medium">
                    {candidate.jlptLevel}
                  </span>
                )}
              </div>

              <div className="space-y-2 mb-3">
                {candidate.usages.map((usage, j) => (
                  <div key={j} className="text-sm pl-3 border-l-2 border-[#E8DAEF]">
                    <span className="font-semibold text-[#4A3728]">{usage.meaning}</span>
                    <span className="text-[#A0522D]"> ({usage.partOfSpeech})</span>
                    {usage.nuance && (
                      <span className="text-[#8E44AD] italic ml-1">— {usage.nuance}</span>
                    )}
                    {usage.exampleSentence && (
                      <p className="mt-1 text-[#4A3728]">{usage.exampleSentence}</p>
                    )}
                    {usage.exampleReading && (
                      <p className="text-xs text-[#A0522D]">{usage.exampleReading}</p>
                    )}
                    {usage.exampleTranslation && (
                      <p className="text-xs text-[#6B5B4F]">{usage.exampleTranslation}</p>
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={() => handleGenerateVariations(candidate)}
                disabled={loading}
                className="w-full py-2 bg-[#DDA0DD] text-white rounded-lg font-medium hover:bg-[#C39BD3] disabled:opacity-50 transition-colors text-sm"
              >
                ✨ Generate Card Variations
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Card variations */}
      {step === 'variations' && variations.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#A0522D]">
            Choose a card variation ({variations.length} options)
          </h2>

          {variations.map((v, i) => (
            <button
              key={i}
              onClick={() => setSelectedVariation(i)}
              className={`w-full text-left bg-white rounded-xl p-4 border-2 transition-all ${
                i === selectedVariation
                  ? 'border-[#FF8C00] shadow-md ring-2 ring-[#FFB347]/30'
                  : 'border-[#FFE4C4] hover:border-[#FFDAB9]'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  i === selectedVariation ? 'bg-[#FF8C00] text-white' : 'bg-[#FFE4C4] text-[#8B4513]'
                }`}>
                  {i + 1}
                </span>
                <span className="text-xs font-medium text-[#A0522D]">
                  {i === 0 ? 'Simple' : i === 1 ? 'Natural' : 'Authentic'}
                </span>
              </div>

              <p className="text-lg text-[#4A3728] mb-1">{v.sentence}</p>
              <p className="text-sm text-[#A0522D] mb-1">{v.sentenceReading}</p>
              <p className="text-sm text-[#6B5B4F] mb-2">{v.sentenceTranslation}</p>

              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="px-2 py-0.5 bg-[#FFF0DC] text-[#8B4513] rounded">{v.meaning}</span>
                <span className="px-2 py-0.5 bg-[#FFF0DC] text-[#8B4513] rounded">{v.partOfSpeech}</span>
                {v.nuance && (
                  <span className="px-2 py-0.5 bg-[#E8DAEF] text-[#6C3483] rounded">{v.nuance}</span>
                )}
              </div>

              {v.notes && (
                <p className="text-xs text-[#A0522D] mt-2 italic">💡 {v.notes}</p>
              )}
            </button>
          ))}

          <button
            onClick={handleMineCard}
            className="w-full py-3 bg-[#FF8C00] text-white rounded-xl font-bold text-lg hover:bg-[#E07800] transition-colors shadow-md"
          >
            ⛏️ Mine This Card!
          </button>
        </div>
      )}

      {/* Done */}
      {step === 'done' && (
        <div className="text-center py-8">
          <div className="text-6xl mb-4">🎉</div>
          <p className="text-lg font-bold text-[#8B4513]">Card mined!</p>
          <p className="text-sm text-[#A0522D] mb-4">Added to your review queue.</p>
          <button
            onClick={() => {
              setStep('search');
              setQuery('');
              setDictResults([]);
              setLlmCandidates([]);
              setVariations([]);
              setSelectedWord(null);
            }}
            className="px-6 py-2 bg-[#FFE4C4] text-[#8B4513] rounded-xl font-medium hover:bg-[#FFDAB9] transition-colors"
          >
            Look up another word
          </button>
        </div>
      )}
    </div>
  );
}
