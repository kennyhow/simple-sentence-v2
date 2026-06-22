'use client';

import { useState, useEffect, useCallback } from 'react';
import type { AppSettings, Card, SrsState, ReviewGrade } from '@/lib/types';
import { SrsEngine } from '@/lib/srs';
import { db } from '@/lib/db';
import { speak } from '@/lib/tts';

interface Props {
  settings: AppSettings;
  onCorrect: (msg?: string) => void;
  onCarrot: () => void;
}

interface ReviewItem {
  card: Card;
  state: SrsState | null;
  isNew: boolean;
}

export function ReviewTab({ settings, onCorrect, onCarrot }: Props) {
  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0 });

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const due = await SrsEngine.getDueCards(settings.maxReviewsPerDay);
      const newCards = await SrsEngine.getNewCards(settings.dailyNewCards);

      const items: ReviewItem[] = [
        ...due.map(d => ({ card: d.card, state: d.state, isNew: false })),
        ...newCards.map(c => ({ card: c, state: null, isNew: true })),
      ];

      // Shuffle
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }

      setQueue(items);
      setCurrentIndex(0);
      setShowAnswer(false);
      setSessionComplete(items.length === 0);
    } finally {
      setLoading(false);
    }
  }, [settings.maxReviewsPerDay, settings.dailyNewCards]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleGrade = useCallback(async (grade: ReviewGrade) => {
    const item = queue[currentIndex];
    if (!item) return;

    const correct = grade >= 3;

    if (item.isNew) {
      // First review of a new card
      const newState = SrsEngine.grade(null, grade);
      newState.cardId = item.card.id;
      await db.srsStates.put(newState);
      await SrsEngine.recordNewCard();
    } else if (item.state) {
      const updated = SrsEngine.grade(item.state, grade);
      await db.srsStates.put(updated);
    }

    await SrsEngine.recordReview(correct);

    setSessionStats(s => ({
      correct: s.correct + (correct ? 1 : 0),
      total: s.total + 1,
    }));

    if (correct) {
      onCarrot();
      if (grade === 5) onCorrect('Perfect! 🌟');
    }

    // Move to next card
    const nextIndex = currentIndex + 1;
    if (nextIndex >= queue.length) {
      setSessionComplete(true);
    } else {
      setCurrentIndex(nextIndex);
      setShowAnswer(false);
    }
  }, [currentIndex, queue, onCarrot, onCorrect]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin text-4xl">🐰</div>
      </div>
    );
  }

  if (sessionComplete) {
    return (
      <div className="max-w-lg mx-auto p-4 text-center py-12">
        <div className="text-6xl mb-4">
          {sessionStats.total === 0 ? '🐰' : sessionStats.correct / sessionStats.total >= 0.8 ? '🎉' : '💪'}
        </div>
        <h2 className="text-xl font-bold text-[#8B4513] mb-2">
          {sessionStats.total === 0 ? 'No cards to review!' : 'Session complete!'}
        </h2>
        {sessionStats.total > 0 && (
          <p className="text-[#A0522D] mb-2">
            {sessionStats.correct}/{sessionStats.total} correct
            ({Math.round((sessionStats.correct / sessionStats.total) * 100)}%)
          </p>
        )}
        <p className="text-sm text-[#A0522D] mb-6">
          {sessionStats.total === 0
            ? 'Mine some words first, then come back! ⛏️'
            : 'Great work! Come back tomorrow for more reviews.'}
        </p>
        {sessionStats.total > 0 && (
          <button
            onClick={loadQueue}
            className="px-6 py-2 bg-[#FFE4C4] text-[#8B4513] rounded-xl font-medium hover:bg-[#FFDAB9] transition-colors"
          >
            Review Again
          </button>
        )}
      </div>
    );
  }

  const item = queue[currentIndex];
  if (!item) return null;

  return (
    <div className="max-w-lg mx-auto p-4 space-y-4">
      {/* Progress */}
      <div className="flex items-center gap-2 text-sm text-[#A0522D]">
        <span>{currentIndex + 1}/{queue.length}</span>
        <div className="flex-1 h-2 bg-[#FFE4C4] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#FF8C00] rounded-full transition-all"
            style={{ width: `${((currentIndex + 1) / queue.length) * 100}%` }}
          />
        </div>
        {item.isNew && (
          <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">NEW</span>
        )}
      </div>

      {/* Card */}
      <div className="bg-white rounded-2xl border-2 border-[#FFE4C4] shadow-lg overflow-hidden">
        {/* Front */}
        <div className="p-6 text-center">
          <div className="text-3xl font-bold text-[#4A3728] mb-2">{item.card.word}</div>
          <div className="text-lg text-[#A0522D] mb-4">{item.card.reading}</div>
          <div className="text-xl text-[#4A3728] mb-2">{item.card.sentence}</div>
          <div className="text-sm text-[#A0522D]">{item.card.sentenceReading}</div>

          <button
            onClick={() => speak(item.card.sentence, 'ja-JP')}
            className="mt-3 text-2xl hover:scale-110 transition-transform"
            title="Play audio"
          >
            🔊
          </button>
        </div>

        {/* Show answer button */}
        {!showAnswer ? (
          <button
            onClick={() => setShowAnswer(true)}
            className="w-full py-4 bg-[#FFE4C4] text-[#8B4513] font-bold text-lg hover:bg-[#FFDAB9] transition-colors"
          >
            Show Answer
          </button>
        ) : (
          <>
            {/* Back */}
            <div className="border-t-2 border-[#FFE4C4] p-6 space-y-2">
              <div>
                <span className="text-xs text-[#A0522D] font-medium">Meaning</span>
                <p className="text-lg text-[#4A3728]">{item.card.meaning}</p>
              </div>
              <div>
                <span className="text-xs text-[#A0522D] font-medium">Part of Speech</span>
                <p className="text-[#4A3728]">{item.card.partOfSpeech}</p>
              </div>
              <div>
                <span className="text-xs text-[#A0522D] font-medium">Translation</span>
                <p className="text-[#6B5B4F]">{item.card.sentenceTranslation}</p>
              </div>
              {item.card.nuance && (
                <div>
                  <span className="text-xs text-[#A0522D] font-medium">Nuance</span>
                  <p className="text-[#8E44AD] italic">{item.card.nuance}</p>
                </div>
              )}
              {item.card.notes && (
                <div>
                  <span className="text-xs text-[#A0522D] font-medium">Notes</span>
                  <p className="text-[#6B5B4F] text-sm">{item.card.notes}</p>
                </div>
              )}
            </div>

            {/* Grade buttons */}
            <div className="border-t-2 border-[#FFE4C4] p-4">
              <p className="text-xs text-center text-[#A0522D] mb-3">How well did you remember?</p>
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => handleGrade(0)} className="py-2 px-1 bg-red-50 text-red-700 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">
                  Blackout<br />😵
                </button>
                <button onClick={() => handleGrade(1)} className="py-2 px-1 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100 transition-colors">
                  Wrong<br />😅
                </button>
                <button onClick={() => handleGrade(2)} className="py-2 px-1 bg-yellow-50 text-yellow-700 rounded-lg text-xs font-medium hover:bg-yellow-100 transition-colors">
                  Almost<br />🤔
                </button>
                <button onClick={() => handleGrade(3)} className="py-2 px-1 bg-lime-50 text-lime-700 rounded-lg text-xs font-medium hover:bg-lime-100 transition-colors">
                  Hard<br />😤
                </button>
                <button onClick={() => handleGrade(4)} className="py-2 px-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">
                  Good<br />😊
                </button>
                <button onClick={() => handleGrade(5)} className="py-2 px-1 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors">
                  Easy<br />🌟
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
