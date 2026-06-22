import Dexie, { type Table } from 'dexie';
import type { Card, SrsState, DailyStats, AppSettings } from './types';

export class SimpleSentenceDB extends Dexie {
  cards!: Table<Card, string>;
  srsStates!: Table<SrsState, string>; // keyed by cardId
  dailyStats!: Table<DailyStats, string>; // keyed by date
  settings!: Table<AppSettings, string>; // keyed by 'main'

  constructor() {
    super('simple-sentence-v2');

    this.version(1).stores({
      cards: 'id, word, reading, createdAt, rotationLevel',
      srsStates: 'cardId, nextReview, ease, interval',
      dailyStats: 'date',
      settings: '&', // singleton
    });
  }
}

export const db = new SimpleSentenceDB();

// ─── Settings helpers ───

const DEFAULT_SETTINGS: AppSettings = {
  llm: {
    apiUrl: '',
    apiKey: '',
    model: 'deepseek-chat',
  },
  dailyNewCards: 10,
  maxReviewsPerDay: 50,
  theme: 'bunny',
};

export async function getSettings(): Promise<AppSettings> {
  const s = await db.settings.get('main');
  return s ?? DEFAULT_SETTINGS;
}

export async function saveSettings(s: AppSettings): Promise<void> {
  await db.settings.put({ ...s, id: 'main' } as AppSettings & { id: string });
}
