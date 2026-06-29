// ─── Dictionary Types ───

export interface DictEntry {
  id: number;
  word: string;          // kanji form, e.g. 食べる
  reading: string;       // kana reading, e.g. たべる
  meanings: string[];    // English meanings
  partsOfSpeech: string[]; // e.g. ["v1", "transitive"]
  jlptLevel?: string;    // "N5" | "N4" | "N3" | "N2" | "N1"
}

// ─── Card Types ───

export interface Card {
  id: string;            // uuid
  word: string;
  reading: string;
  sentence: string;
  sentenceReading: string;
  sentenceTranslation: string;
  meaning: string;
  partOfSpeech: string;
  jlptLevel?: string;
  nuance?: string;
  notes?: string;        // extra user notes
  rotationLevel: number; // 1=simple, 2=natural, 3=authentic
  parentCardId?: string; // for rotated cards
  createdAt: string;     // ISO date
}

// ─── SRS Types (SM-2) ───

export interface SrsState {
  cardId: string;
  ease: number;          // 1.3 min, 2.5 default
  interval: number;      // days until next review
  repetitions: number;   // consecutive correct answers
  nextReview: string;    // ISO date
  lastReview: string;    // ISO date
  totalReviews: number;
  totalCorrect: number;
}

export type ReviewGrade = 0 | 1 | 2 | 3 | 4 | 5;
// 0 = complete blackout
// 1 = incorrect, but recognized upon seeing answer
// 2 = incorrect, but answer seemed easy to recall
// 3 = correct with serious difficulty
// 4 = correct after hesitation
// 5 = perfect response

// ─── LLM Types ───

export interface LlmSettings {
  apiUrl: string;
  apiKey: string;
  model: string;
}

export interface CandidateWord {
  word: string;
  reading: string;
  jlptLevel?: string;
  pitchAccent?: string;
  usages: WordUsage[];
}

export interface WordUsage {
  meaning: string;
  partOfSpeech: string;
  exampleSentence?: string;
  exampleReading?: string;
  exampleTranslation?: string;
  nuance?: string;
}

export interface CardVariation {
  sentence: string;
  sentenceReading: string;
  sentenceTranslation: string;
  meaning: string;
  partOfSpeech: string;
  nuance?: string;
  notes?: string;
}

export interface LlmLookupResponse {
  candidates: CandidateWord[];
}

export interface LlmCardResponse {
  variations: CardVariation[];
}

// ─── App Settings ───

export interface AppSettings {
  id?: string;              // DB key (always 'main')
  llm: LlmSettings;
  dailyNewCards: number;    // max new cards per day
  maxReviewsPerDay: number; // max reviews per day
  theme: 'bunny' | 'dark' | 'light';
}

// ─── Stats ───

export interface DailyStats {
  date: string;            // YYYY-MM-DD
  newCardsLearned: number;
  reviewsCompleted: number;
  reviewsCorrect: number;
  totalTimeSeconds: number;
}
