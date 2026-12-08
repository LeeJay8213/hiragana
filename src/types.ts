export type ScriptMode = 'hiragana' | 'katakana' | 'mixed';

export type QuizMode = 'listen-choose' | 'see-type' | 'draw-kana';

export type QuizOrderMode = 'srs' | 'random';

export type InputLanguage = 'both' | 'romaji' | 'hangul';

export type SpeechSpeed = 'normal' | 'slow';

export type VoiceGender = 'female' | 'male' | 'mixed';

export type QuestionCountOption = 10 | 20 | 'all';

export type KanaFontId =
  | 'shippori'
  | 'klee'
  | 'noto-sans'
  | 'zen-maru'
  | 'kiwi-maru'
  | 'yuji-syuku';

export type AppView = 'quiz' | 'chart' | 'memory';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export type CardReason = 'due' | 'weak' | 'new' | 'ahead' | 'random';

export type KanaRowId =
  | 'a'
  | 'ka'
  | 'sa'
  | 'ta'
  | 'na'
  | 'ha'
  | 'ma'
  | 'ya'
  | 'ra'
  | 'wa';

export interface KanaChar {
  id: string;
  row: KanaRowId;
  col: 0 | 1 | 2 | 3 | 4; // a, i, u, e, o columns
  hiragana: string;
  katakana: string;
  romaji: string;
  romajiAccepted: string[];
  hangul: string;
  hangulAccepted: string[];
  ttsText: string;
  soundGroup: string;
  note?: string;
}

export interface KanaRowMeta {
  id: KanaRowId;
  label: string;
  hiraganaHead: string;
  katakanaHead: string;
  romajiHead: string;
}

export interface SrsCardState {
  key: string; // `${kanaId}:${script}`
  kanaId: string;
  script: 'hiragana' | 'katakana';
  stage: number; // 0 = lapsed/immediate, 1..8+ = Ebbinghaus steps
  ease: number; // multiplier for long-term intervals
  intervalMs: number; // current scheduled interval in ms
  nextReviewAt: number; // epoch ms
  lastReviewedAt: number; // epoch ms
  correctCount: number;
  wrongCount: number;
  lapseCount: number;
  streak: number;
}

export type SrsStore = Record<string, SrsCardState>;

export interface QuizQuestion {
  id: string;
  kana: KanaChar;
  script: 'hiragana' | 'katakana';
  displayChar: string;
  reason: CardReason;
  choices: {
    kana: KanaChar;
    script: 'hiragana' | 'katakana';
    displayChar: string;
  }[];
}

export interface QuizSettings {
  quizMode: QuizMode;
  orderMode: QuizOrderMode;
  scriptMode: ScriptMode;
  inputLanguage: InputLanguage;
  selectedRows: KanaRowId[];
  questionCount: QuestionCountOption;
  speechSpeed: SpeechSpeed;
  voiceGender: VoiceGender;
  kanaFont: KanaFontId;
  soundEffects: boolean;
}

export interface HandwritingGradeResult {
  isCorrect: boolean;
  recognizedChar: string;
  similarityScore: number;
  feedback: string;
}

export interface AnswerHistoryItem {
  question: QuizQuestion;
  isCorrect: boolean;
  userAnswer: string;
  rating: SrsRating;
  nextIntervalMs: number;
}
