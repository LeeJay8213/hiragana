import type {
  KanaChar,
  SrsCardState,
  SrsRating,
  SrsStore,
} from '../types';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Ebbinghaus Forgetting Curve intervals tuned for frequent daily practice (10~20 sessions/day):
 * Stage 0: 1 min   (just missed / immediate re-encoding)
 * Stage 1: 10 min  (short-term consolidation)
 * Stage 2: 30 min  (Ebbinghaus 1st drop)
 * Stage 3: 2 hr    (same-day reinforcement)
 * Stage 4: 8 hr    (evening / half-day check)
 * Stage 5: 1 day   (24-hour curve point)
 * Stage 6: 3 days  (multi-day retention)
 * Stage 7: 7 days  (1-week retention)
 * Stage 8+: previous interval * ease (14d, 30d, up to 90d)
 */
export const EBBINGHAUS_STEPS_MS = [
  1 * MINUTE,
  10 * MINUTE,
  30 * MINUTE,
  2 * HOUR,
  8 * HOUR,
  1 * DAY,
  3 * DAY,
  7 * DAY,
];

const MAX_INTERVAL_MS = 90 * DAY;

export function makeSrsKey(
  kanaId: string,
  script: 'hiragana' | 'katakana'
): string {
  return `${kanaId}:${script}`;
}

export function isWeakCard(card: SrsCardState | undefined): boolean {
  if (!card) return false;
  if (card.stage === 0 && card.wrongCount > 0) return true;
  const total = card.correctCount + card.wrongCount;
  if (total === 0) return false;
  const accuracy = card.correctCount / total;
  return card.wrongCount >= 2 && accuracy < 0.72;
}

export function isLongTermCard(card: SrsCardState | undefined): boolean {
  return Boolean(card && card.stage >= 5);
}

/**
 * Estimate current memory retention (0..100%) using Ebbinghaus exponential decay:
 * R(t) = e^(-t / S), scaled so R = 50% right at the scheduled nextReviewAt timestamp.
 */
export function estimateRetentionPercent(
  card: SrsCardState | undefined,
  now: number = Date.now()
): number {
  if (!card || card.lastReviewedAt <= 0) return 0;
  const elapsed = Math.max(0, now - card.lastReviewedAt);
  const stability = Math.max(card.intervalMs, MINUTE);
  // ln(2) ~= 0.6931 so at elapsed === stability, retention is ~50%
  const raw = Math.exp((-Math.LN2 * elapsed) / stability);
  return Math.max(5, Math.min(100, Math.round(raw * 100)));
}

export function computeNextCardState(
  prev: SrsCardState | undefined,
  kanaId: string,
  script: 'hiragana' | 'katakana',
  rating: SrsRating,
  now: number = Date.now()
): SrsCardState {
  const key = makeSrsKey(kanaId, script);
  const base: SrsCardState = prev ?? {
    key,
    kanaId,
    script,
    stage: 0,
    ease: 2.3,
    intervalMs: MINUTE,
    nextReviewAt: now,
    lastReviewedAt: 0,
    correctCount: 0,
    wrongCount: 0,
    lapseCount: 0,
    streak: 0,
  };

  if (rating === 'again') {
    const intervalMs = EBBINGHAUS_STEPS_MS[0]; // 1 min
    return {
      ...base,
      stage: 0,
      ease: Math.max(1.3, Number((base.ease - 0.2).toFixed(2))),
      intervalMs,
      nextReviewAt: now + intervalMs,
      lastReviewedAt: now,
      wrongCount: base.wrongCount + 1,
      lapseCount: base.lapseCount + 1,
      streak: 0,
    };
  }

  let nextStage = base.stage;
  let nextEase = base.ease;
  let intervalMs: number;

  if (rating === 'hard') {
    // Stay at current stage (or step to stage 1 if unseen/lapsed), shorten slightly
    nextStage = base.lastReviewedAt === 0 ? 1 : Math.max(1, base.stage);
    nextEase = Math.max(1.3, Number((base.ease - 0.1).toFixed(2)));
    const stepMs =
      EBBINGHAUS_STEPS_MS[
        Math.min(nextStage, EBBINGHAUS_STEPS_MS.length - 1)
      ];
    intervalMs = Math.max(5 * MINUTE, Math.round(stepMs * 0.65));
  } else if (rating === 'easy') {
    // Jump ahead by 2 steps so already-known letters stay out of the way
    nextStage = base.lastReviewedAt === 0 ? 4 : base.stage + 2;
    nextEase = Math.min(2.8, Number((base.ease + 0.12).toFixed(2)));
    if (nextStage < EBBINGHAUS_STEPS_MS.length) {
      intervalMs = EBBINGHAUS_STEPS_MS[nextStage];
    } else {
      const scaled = Math.round(Math.max(base.intervalMs, 7 * DAY) * nextEase * 1.25);
      intervalMs = Math.min(MAX_INTERVAL_MS, scaled);
    }
  } else {
    // 'good' (standard Ebbinghaus step progression)
    nextStage = base.lastReviewedAt === 0 ? 1 : base.stage + 1;
    nextEase = Math.min(2.7, Number((base.ease + 0.03).toFixed(2)));
    if (nextStage < EBBINGHAUS_STEPS_MS.length) {
      intervalMs = EBBINGHAUS_STEPS_MS[nextStage];
    } else {
      const scaled = Math.round(Math.max(base.intervalMs, 7 * DAY) * nextEase);
      intervalMs = Math.min(MAX_INTERVAL_MS, scaled);
    }
  }

  return {
    ...base,
    stage: nextStage,
    ease: nextEase,
    intervalMs,
    nextReviewAt: now + intervalMs,
    lastReviewedAt: now,
    correctCount: base.correctCount + 1,
    streak: base.streak + 1,
  };
}

export function formatIntervalKorean(ms: number): string {
  if (ms < MINUTE) return '곧 바로';
  const mins = Math.round(ms / MINUTE);
  if (mins < 60) return `${mins}분 뒤`;
  const hours = Math.round(ms / HOUR);
  if (hours < 24) return `${hours}시간 뒤`;
  const days = Math.round(ms / DAY);
  return `${days}일 뒤`;
}

export function formatRelativeDue(
  nextReviewAt: number,
  now: number = Date.now()
): string {
  const diff = nextReviewAt - now;
  if (diff <= 0) return '지금 복습';
  return formatIntervalKorean(diff);
}

export function getStageLabel(card: SrsCardState | undefined): string {
  if (!card || card.lastReviewedAt === 0) return '미학습';
  if (card.stage === 0) return '재학습 필요';
  if (card.stage <= 2) return '초기 기억';
  if (card.stage <= 4) return '당일 복습';
  if (card.stage <= 6) return '단기 정착';
  return '장기 기억';
}

export interface ScopeSrsSummary {
  total: number;
  dueNow: number;
  weakCount: number;
  newCount: number;
  learningCount: number;
  longTermCount: number;
  nextUpcomingAt: number | null;
}

export function summarizeScopeSrs(
  pool: { kana: KanaChar; script: 'hiragana' | 'katakana' }[],
  store: SrsStore,
  now: number = Date.now()
): ScopeSrsSummary {
  let dueNow = 0;
  let weakCount = 0;
  let newCount = 0;
  let learningCount = 0;
  let longTermCount = 0;
  let nextUpcomingAt: number | null = null;

  for (const item of pool) {
    const key = makeSrsKey(item.kana.id, item.script);
    const card = store[key];
    if (!card || card.lastReviewedAt === 0) {
      newCount += 1;
      continue;
    }

    if (isWeakCard(card)) {
      weakCount += 1;
    }

    if (card.nextReviewAt <= now) {
      dueNow += 1;
    } else if (nextUpcomingAt === null || card.nextReviewAt < nextUpcomingAt) {
      nextUpcomingAt = card.nextReviewAt;
    }

    if (isLongTermCard(card)) {
      longTermCount += 1;
    } else {
      learningCount += 1;
    }
  }

  return {
    total: pool.length,
    dueNow,
    weakCount,
    newCount,
    learningCount,
    longTermCount,
    nextUpcomingAt,
  };
}
