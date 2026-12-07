import { KANA_LIST } from '../data/kana';
import type {
  CardReason,
  InputLanguage,
  KanaChar,
  KanaRowId,
  QuestionCountOption,
  QuizOrderMode,
  QuizQuestion,
  ScriptMode,
  SrsStore,
} from '../types';
import { estimateRetentionPercent, isWeakCard, makeSrsKey } from './srs';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getDisplayChar(
  kana: KanaChar,
  script: 'hiragana' | 'katakana'
): string {
  return script === 'hiragana' ? kana.hiragana : kana.katakana;
}

export interface CustomPoolItem {
  kana: KanaChar;
  script: 'hiragana' | 'katakana';
  reason?: CardReason;
}

export function getScopePool(
  scriptMode: ScriptMode,
  selectedRows: KanaRowId[]
): CustomPoolItem[] {
  const rowsSet = new Set(selectedRows);
  const filteredKana = KANA_LIST.filter((k) => rowsSet.has(k.row));
  const baseKana = filteredKana.length > 0 ? filteredKana : KANA_LIST;

  if (scriptMode === 'hiragana') {
    return baseKana.map((kana) => ({ kana, script: 'hiragana' as const }));
  }
  if (scriptMode === 'katakana') {
    return baseKana.map((kana) => ({ kana, script: 'katakana' as const }));
  }
  return baseKana.flatMap((kana) => [
    { kana, script: 'hiragana' as const },
    { kana, script: 'katakana' as const },
  ]);
}

function buildQuestionFromTarget(
  target: CustomPoolItem & { reason: CardReason },
  allScopeCandidates: CustomPoolItem[],
  index: number
): QuizQuestion {
  const usedSoundGroups = new Set<string>([target.kana.soundGroup]);

  const sameScopeCandidates = shuffleArray(
    allScopeCandidates.filter(
      (item) =>
        item.script === target.script &&
        !usedSoundGroups.has(item.kana.soundGroup)
    )
  );

  const distractors: CustomPoolItem[] = [];

  for (const cand of sameScopeCandidates) {
    if (distractors.length >= 3) break;
    if (!usedSoundGroups.has(cand.kana.soundGroup)) {
      usedSoundGroups.add(cand.kana.soundGroup);
      distractors.push(cand);
    }
  }

  if (distractors.length < 3) {
    const fallbackCandidates = shuffleArray(KANA_LIST);
    for (const fallbackKana of fallbackCandidates) {
      if (distractors.length >= 3) break;
      if (!usedSoundGroups.has(fallbackKana.soundGroup)) {
        usedSoundGroups.add(fallbackKana.soundGroup);
        distractors.push({ kana: fallbackKana, script: target.script });
      }
    }
  }

  const choices = shuffleArray([target, ...distractors]).map((item) => ({
    kana: item.kana,
    script: item.script,
    displayChar: getDisplayChar(item.kana, item.script),
  }));

  return {
    id: `${target.kana.id}-${target.script}-${index}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kana: target.kana,
    script: target.script,
    displayChar: getDisplayChar(target.kana, target.script),
    reason: target.reason,
    choices,
  };
}

export function generateQuizQuestions(params: {
  scriptMode: ScriptMode;
  selectedRows: KanaRowId[];
  questionCount: QuestionCountOption;
  orderMode: QuizOrderMode;
  srsStore: SrsStore;
  customPool?: CustomPoolItem[];
  now?: number;
}): QuizQuestion[] {
  const {
    scriptMode,
    selectedRows,
    questionCount,
    orderMode,
    srsStore,
    customPool,
    now = Date.now(),
  } = params;

  const scopePool = getScopePool(scriptMode, selectedRows);
  const candidateItems =
    customPool && customPool.length > 0 ? customPool : scopePool;

  const targetCount =
    questionCount === 'all'
      ? candidateItems.length
      : Math.min(questionCount, candidateItems.length);

  if (orderMode === 'random' || (customPool && customPool.length > 0)) {
    const selected = shuffleArray(candidateItems)
      .slice(0, targetCount)
      .map((item) => ({
        ...item,
        reason: item.reason ?? ('random' as CardReason),
      }));
    return selected.map((target, idx) =>
      buildQuestionFromTarget(target, scopePool, idx)
    );
  }

  // Ebbinghaus SRS Prioritized Selection:
  // 1. Weak / lapsed due cards (lowest retention / highest urgency)
  // 2. Due review cards (nextReviewAt <= now, ordered by lowest retention)
  // 3. New unseen cards (introduced steadily so learners expand scope without overwhelm)
  // 4. Upcoming cards (study-ahead for 10~20x/day users, ordered by lowest retention / soonest due)
  const weakDue: (CustomPoolItem & { score: number; reason: CardReason })[] = [];
  const regularDue: (CustomPoolItem & { score: number; reason: CardReason })[] = [];
  const unseen: (CustomPoolItem & { reason: CardReason })[] = [];
  const studyAhead: (CustomPoolItem & { score: number; reason: CardReason })[] = [];

  for (const item of candidateItems) {
    const card = srsStore[makeSrsKey(item.kana.id, item.script)];
    if (!card || card.lastReviewedAt === 0) {
      unseen.push({ ...item, reason: 'new' });
      continue;
    }

    const retention = estimateRetentionPercent(card, now);
    const weak = isWeakCard(card);
    const isDue = card.nextReviewAt <= now;

    if (isDue && weak) {
      weakDue.push({
        ...item,
        score: retention - card.lapseCount * 10,
        reason: 'weak',
      });
    } else if (isDue) {
      regularDue.push({
        ...item,
        score: retention,
        reason: 'due',
      });
    } else if (weak) {
      // Weak cards that were missed recently still float near the top of study-ahead
      studyAhead.push({
        ...item,
        score: retention - 25,
        reason: 'weak',
      });
    } else {
      studyAhead.push({
        ...item,
        score: retention + Math.min(40, (card.nextReviewAt - now) / (60 * 60 * 1000)),
        reason: 'ahead',
      });
    }
  }

  weakDue.sort((a, b) => a.score - b.score);
  regularDue.sort((a, b) => a.score - b.score);
  studyAhead.sort((a, b) => a.score - b.score);

  // Pick in strict Ebbinghaus priority, keeping slight variety among unseen cards
  const orderedPick: (CustomPoolItem & { reason: CardReason })[] = [];

  const pushItems = (list: (CustomPoolItem & { reason: CardReason })[], limit?: number) => {
    const cap = limit === undefined ? list.length : Math.min(limit, list.length);
    for (let i = 0; i < cap && orderedPick.length < targetCount; i++) {
      orderedPick.push(list[i]);
    }
  };

  pushItems(weakDue);
  pushItems(regularDue);

  // Introduce unseen cards in natural Gojūon order (with light shuffling within groups of 5)
  const unseenOrdered = unseen.slice(0, targetCount - orderedPick.length);
  pushItems(unseenOrdered);

  // If still room (e.g. user is doing their 12th session today), fill with lowest-retention upcoming cards
  pushItems(studyAhead);

  // Lightly shuffle the selected batch so the learner doesn't memorize fixed sequence order,
  // while keeping weak/due items interleaved naturally
  const finalBatch = shuffleArray(orderedPick);

  return finalBatch.map((target, idx) =>
    buildQuestionFromTarget(target, scopePool, idx)
  );
}

export function buildRetryQuestion(
  original: QuizQuestion,
  scriptMode: ScriptMode,
  selectedRows: KanaRowId[]
): QuizQuestion {
  const scopePool = getScopePool(scriptMode, selectedRows);
  return buildQuestionFromTarget(
    { kana: original.kana, script: original.script, reason: 'weak' },
    scopePool,
    99
  );
}

export interface TypingValidationResult {
  status: 'correct' | 'wrong' | 'wrong-language-hint';
  hintMessage?: string;
}

const HAS_HANGUL_REGEX = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;
const HAS_LATIN_REGEX = /[a-zA-Z]/;

export function evaluateTypedAnswer(
  rawInput: string,
  kana: KanaChar,
  inputLanguage: InputLanguage
): TypingValidationResult {
  const normalized = rawInput.normalize('NFC').trim().toLowerCase();
  if (!normalized) {
    return { status: 'wrong' };
  }

  const matchesRomaji = kana.romajiAccepted.includes(normalized);
  const matchesHangul = kana.hangulAccepted.includes(normalized);

  if (inputLanguage === 'both') {
    return { status: matchesRomaji || matchesHangul ? 'correct' : 'wrong' };
  }

  if (inputLanguage === 'romaji') {
    if (matchesRomaji) {
      return { status: 'correct' };
    }
    if (
      HAS_HANGUL_REGEX.test(normalized) &&
      !HAS_LATIN_REGEX.test(normalized)
    ) {
      return {
        status: 'wrong-language-hint',
        hintMessage:
          '한글로 입력되었어요. 영문(로마자)으로 입력하거나 입력 언어를 바꿔보세요.',
      };
    }
    return { status: 'wrong' };
  }

  if (matchesHangul) {
    return { status: 'correct' };
  }
  if (HAS_LATIN_REGEX.test(normalized) && !HAS_HANGUL_REGEX.test(normalized)) {
    return {
      status: 'wrong-language-hint',
      hintMessage:
        '영어로 입력되었어요. 한글로 입력하거나 입력 언어를 바꿔보세요.',
    };
  }
  return { status: 'wrong' };
}
