import { db } from './db';
import type { SrsState, ReviewGrade } from './types';

/**
 * SM-2 algorithm implementation.
 * Based on: https://www.supermemo.com/en/archives1990-2015/english/ol/sm2
 */
export const SrsEngine = {
  DEFAULT_EASE: 2.5,
  MIN_EASE: 1.3,

  /**
   * Calculate the next SRS state based on a review grade.
   * Returns the updated SrsState (not yet persisted).
   */
  grade(state: SrsState | null, grade: ReviewGrade, now: Date = new Date()): SrsState {
    const prev = state ?? {
      cardId: '', // will be set by caller
      ease: this.DEFAULT_EASE,
      interval: 0,
      repetitions: 0,
      nextReview: now.toISOString(),
      lastReview: now.toISOString(),
      totalReviews: 0,
      totalCorrect: 0,
    };

    let { ease, interval, repetitions } = prev;
    const totalReviews = prev.totalReviews + 1;
    const totalCorrect = prev.totalCorrect + (grade >= 3 ? 1 : 0);

    if (grade >= 3) {
      // Correct response
      if (repetitions === 0) {
        interval = 1;
      } else if (repetitions === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ease);
      }
      repetitions += 1;
    } else {
      // Incorrect response — reset
      repetitions = 0;
      interval = 1;
    }

    // Update ease factor
    ease = ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
    if (ease < this.MIN_EASE) ease = this.MIN_EASE;

    const nextReview = new Date(now);
    nextReview.setDate(nextReview.getDate() + interval);
    nextReview.setHours(0, 0, 0, 0);

    return {
      cardId: prev.cardId,
      ease,
      interval,
      repetitions,
      nextReview: nextReview.toISOString(),
      lastReview: now.toISOString(),
      totalReviews,
      totalCorrect,
    };
  },

  /**
   * Get cards due for review today, ordered by priority.
   * Priority: overdue > new > lower ease > higher interval.
   */
  async getDueCards(limit: number): Promise<Array<{ card: import('./types').Card; state: SrsState }>> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Get all SRS states due today or earlier
    const dueStates = await db.srsStates
      .where('nextReview')
      .belowOrEqual(today.toISOString())
      .sortBy('nextReview');

    const results: Array<{ card: import('./types').Card; state: SrsState }> = [];

    for (const state of dueStates) {
      if (results.length >= limit) break;
      const card = await db.cards.get(state.cardId);
      if (card) {
        results.push({ card, state });
      }
    }

    return results;
  },

  /**
   * Get new cards that haven't been reviewed yet (no SRS state).
   */
  async getNewCards(limit: number): Promise<import('./types').Card[]> {
    const allCards = await db.cards.toArray();
    const allStates = await db.srsStates.toArray();
    const reviewedIds = new Set(allStates.map(s => s.cardId));

    const newCards = allCards
      .filter(c => !reviewedIds.has(c.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);

    return newCards;
  },

  /**
   * Get stats for today.
   */
  async getTodayStats(): Promise<{ due: number; new: number; completed: number }> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const dueStates = await db.srsStates
      .where('nextReview')
      .belowOrEqual(today.toISOString())
      .count();

    const allCards = await db.cards.count();
    const allStates = await db.srsStates.count();
    const newCards = allCards - allStates;

    const todayStr = today.toISOString().split('T')[0];
    const todayStats = await db.dailyStats.get(todayStr);

    return {
      due: dueStates,
      new: Math.max(0, newCards),
      completed: todayStats?.reviewsCompleted ?? 0,
    };
  },

  /**
   * Record a completed review in daily stats.
   */
  async recordReview(correct: boolean): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const existing = await db.dailyStats.get(today);

    if (existing) {
      await db.dailyStats.put({
        ...existing,
        reviewsCompleted: existing.reviewsCompleted + 1,
        reviewsCorrect: existing.reviewsCorrect + (correct ? 1 : 0),
      });
    } else {
      await db.dailyStats.put({
        date: today,
        newCardsLearned: 0,
        reviewsCompleted: 1,
        reviewsCorrect: correct ? 1 : 0,
        totalTimeSeconds: 0,
      });
    }
  },

  /**
   * Record a new card learned in daily stats.
   */
  async recordNewCard(): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const existing = await db.dailyStats.get(today);

    if (existing) {
      await db.dailyStats.put({
        ...existing,
        newCardsLearned: existing.newCardsLearned + 1,
      });
    } else {
      await db.dailyStats.put({
        date: today,
        newCardsLearned: 1,
        reviewsCompleted: 0,
        reviewsCorrect: 0,
        totalTimeSeconds: 0,
      });
    }
  },
};
