import { useEffect, useMemo, useRef, useState } from 'react';
import { GojuonChart } from './components/GojuonChart';
import { MemoryView } from './components/MemoryView';
import { QuizStage } from './components/QuizStage';
import { SettingsPanel } from './components/SettingsPanel';
import { TopBar } from './components/TopBar';
import { getKanaFontStack } from './data/fonts';
import { ALL_ROW_IDS } from './data/kana';
import type {
  AnswerHistoryItem,
  AppView,
  KanaChar,
  KanaRowId,
  QuizQuestion,
  QuizSettings,
  SrsCardState,
  SrsRating,
  SrsStore,
} from './types';
import {
  buildRetryQuestion,
  generateQuizQuestions,
  getScopePool,
} from './utils/quiz';
import {
  computeNextCardState,
  makeSrsKey,
  summarizeScopeSrs,
} from './utils/srs';

const SETTINGS_STORAGE_KEY = 'gojuon_quiz_settings_v4';
const LEGACY_SETTINGS_KEY = 'gojuon_quiz_settings_v3';
const SRS_STORAGE_KEY = 'gojuon_quiz_srs_v1';

const DEFAULT_SETTINGS: QuizSettings = {
  quizMode: 'listen-choose',
  orderMode: 'srs',
  scriptMode: 'hiragana',
  inputLanguage: 'both',
  selectedRows: [...ALL_ROW_IDS],
  questionCount: 10,
  speechSpeed: 'normal',
  voiceGender: 'female',
  kanaFont: 'yuji-syuku',
  soundEffects: true,
};

function loadSavedSettings(): QuizSettings {
  try {
    const rawV4 = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<QuizSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        selectedRows:
          Array.isArray(parsed.selectedRows) && parsed.selectedRows.length > 0
            ? parsed.selectedRows
            : [...ALL_ROW_IDS],
      };
    }

    const rawLegacy = window.localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as Partial<QuizSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        kanaFont: 'yuji-syuku',
        selectedRows:
          Array.isArray(parsed.selectedRows) && parsed.selectedRows.length > 0
            ? parsed.selectedRows
            : [...ALL_ROW_IDS],
      };
    }

    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedSrs(): SrsStore {
  try {
    const raw = window.localStorage.getItem(SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SrsStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('quiz');
  const [settings, setSettings] = useState<QuizSettings>(loadSavedSettings);
  const [srsStore, setSrsStore] = useState<SrsStore>(loadSavedSrs);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--font-kana',
      getKanaFontStack(settings.kanaFont)
    );
  }, [settings.kanaFont]);

  // Periodic tick every 30s so due counts & relative intervals stay fresh when app stays open
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => {
      setClockTick(Date.now());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    generateQuizQuestions({
      scriptMode: settings.scriptMode,
      selectedRows: settings.selectedRows,
      questionCount: settings.questionCount,
      orderMode: settings.orderMode,
      srsStore: loadSavedSrs(),
    })
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [history, setHistory] = useState<AnswerHistoryItem[]>([]);
  const [streak, setStreak] = useState(0);
  const [roundLabel, setRoundLabel] = useState<string | null>(null);

  const retriedInRoundRef = useRef<Set<string>>(new Set());
  const lastAnswerPreStateRef = useRef<{
    key: string;
    kanaId: string;
    script: 'hiragana' | 'katakana';
    question: QuizQuestion;
    initialCorrect: boolean;
    prevCard: SrsCardState | undefined;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(settings)
      );
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(srsStore));
    } catch {
      // ignore storage errors
    }
  }, [srsStore]);

  const scopePool = useMemo(
    () => getScopePool(settings.scriptMode, settings.selectedRows),
    [settings.scriptMode, settings.selectedRows]
  );

  const srsSummary = useMemo(
    () => summarizeScopeSrs(scopePool, srsStore, clockTick),
    [scopePool, srsStore, clockTick]
  );

  // Total due count across all hiragana + katakana cards for top nav indicator
  const totalDueCount = useMemo(() => {
    let count = 0;
    for (const card of Object.values(srsStore)) {
      if (card.lastReviewedAt > 0 && card.nextReviewAt <= clockTick) {
        count += 1;
      }
    }
    return count;
  }, [srsStore, clockTick]);

  const startFreshRound = (
    nextSettings: QuizSettings = settings,
    nextStore: SrsStore = srsStore
  ) => {
    const now = Date.now();
    setClockTick(now);
    const nextQuestions = generateQuizQuestions({
      scriptMode: nextSettings.scriptMode,
      selectedRows: nextSettings.selectedRows,
      questionCount: nextSettings.questionCount,
      orderMode: nextSettings.orderMode,
      srsStore: nextStore,
      now,
    });
    retriedInRoundRef.current = new Set();
    lastAnswerPreStateRef.current = null;
    setQuestions(nextQuestions);
    setCurrentIndex(0);
    setHistory([]);
    setStreak(0);
    setRoundLabel(null);
    setActiveView('quiz');
  };

  const handleUpdateSettings = (patch: Partial<QuizSettings>) => {
    const nextSettings: QuizSettings = { ...settings, ...patch };
    setSettings(nextSettings);

    const needsRegenerate =
      patch.quizMode !== undefined ||
      patch.orderMode !== undefined ||
      patch.scriptMode !== undefined ||
      patch.selectedRows !== undefined ||
      patch.questionCount !== undefined;

    if (needsRegenerate) {
      startFreshRound(nextSettings, srsStore);
    }
  };

  const handleCommitAnswer = (params: {
    question: QuizQuestion;
    isCorrect: boolean;
    userAnswer: string;
    rating: SrsRating;
  }): { nextIntervalMs: number; queuedRetry: boolean } => {
    const { question, isCorrect, userAnswer, rating } = params;
    const now = Date.now();
    const key = makeSrsKey(question.kana.id, question.script);
    const prevCard = srsStore[key];

    // Save pre-answer snapshot so Anki Hard/Easy or handwriting override is clean & idempotent
    lastAnswerPreStateRef.current = {
      key,
      kanaId: question.kana.id,
      script: question.script,
      question,
      initialCorrect: isCorrect,
      prevCard,
    };

    const nextCard = computeNextCardState(
      prevCard,
      question.kana.id,
      question.script,
      rating,
      now
    );

    setSrsStore((prev) => ({
      ...prev,
      [key]: nextCard,
    }));
    setClockTick(now);

    setHistory((prev) => [
      ...prev,
      {
        question,
        isCorrect,
        userAnswer,
        rating,
        nextIntervalMs: nextCard.intervalMs,
      },
    ]);

    if (isCorrect) {
      setStreak((prev) => prev + 1);
      return { nextIntervalMs: nextCard.intervalMs, queuedRetry: false };
    }

    setStreak(0);

    // In Ebbinghaus SRS mode, re-queue a missed card once inside the same round (3 cards later)
    let queuedRetry = false;
    if (
      settings.orderMode === 'srs' &&
      !retriedInRoundRef.current.has(key)
    ) {
      retriedInRoundRef.current.add(key);
      queuedRetry = true;
      const retryQuestion = buildRetryQuestion(
        question,
        settings.scriptMode,
        settings.selectedRows
      );
      setQuestions((prev) => {
        const next = [...prev];
        const insertAt = Math.min(currentIndex + 3, next.length);
        next.splice(insertAt, 0, retryQuestion);
        return next;
      });
    }

    return { nextIntervalMs: nextCard.intervalMs, queuedRetry };
  };

  const handleAdjustLastRating = (rating: SrsRating) => {
    const snap = lastAnswerPreStateRef.current;
    if (!snap) return;
    const now = Date.now();
    const adjusted = computeNextCardState(
      snap.prevCard,
      snap.kanaId,
      snap.script,
      rating,
      now
    );

    setSrsStore((prev) => ({
      ...prev,
      [snap.key]: adjusted,
    }));
    setClockTick(now);

    const nowCorrect = rating !== 'again';
    if (!snap.initialCorrect && nowCorrect) {
      setStreak((s) => s + 1);
    } else if (snap.initialCorrect && !nowCorrect) {
      setStreak(0);
    }

    if (
      !nowCorrect &&
      settings.orderMode === 'srs' &&
      !retriedInRoundRef.current.has(snap.key)
    ) {
      retriedInRoundRef.current.add(snap.key);
      const retryQuestion = buildRetryQuestion(
        snap.question,
        settings.scriptMode,
        settings.selectedRows
      );
      setQuestions((prev) => {
        const next = [...prev];
        const insertAt = Math.min(currentIndex + 3, next.length);
        next.splice(insertAt, 0, retryQuestion);
        return next;
      });
    }

    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const updated = [...prev];
      const last = updated[updated.length - 1];
      updated[updated.length - 1] = {
        ...last,
        isCorrect: nowCorrect,
        rating,
        nextIntervalMs: adjusted.intervalMs,
      };
      return updated;
    });
  };

  const handleNextQuestion = () => {
    lastAnswerPreStateRef.current = null;
    setCurrentIndex((prev) => prev + 1);
  };

  const handlePracticeMissedFromSummary = (missedQuestions: QuizQuestion[]) => {
    const customPool = missedQuestions.map((q) => ({
      kana: q.kana,
      script: q.script,
      reason: 'weak' as const,
    }));
    const nextQuestions = generateQuizQuestions({
      scriptMode: settings.scriptMode,
      selectedRows: settings.selectedRows,
      questionCount: 'all',
      orderMode: settings.orderMode,
      srsStore,
      customPool,
    });
    retriedInRoundRef.current = new Set();
    lastAnswerPreStateRef.current = null;
    setQuestions(nextQuestions);
    setCurrentIndex(0);
    setHistory([]);
    setStreak(0);
    setRoundLabel('틀린 문자 집중 복습');
    setActiveView('quiz');
  };

  const handleStartFocusedQuiz = (
    items: { kana: KanaChar; script: 'hiragana' | 'katakana' }[],
    label: string
  ) => {
    if (items.length === 0) return;
    const nextQuestions = generateQuizQuestions({
      scriptMode: settings.scriptMode,
      selectedRows: settings.selectedRows,
      questionCount: 'all',
      orderMode: settings.orderMode,
      srsStore,
      customPool: items.map((item) => ({ ...item, reason: 'due' as const })),
    });
    retriedInRoundRef.current = new Set();
    lastAnswerPreStateRef.current = null;
    setQuestions(nextQuestions);
    setCurrentIndex(0);
    setHistory([]);
    setStreak(0);
    setRoundLabel(label);
    setActiveView('quiz');
  };

  const handlePracticeRow = (rowId: KanaRowId) => {
    const nextSettings: QuizSettings = {
      ...settings,
      selectedRows: [rowId],
    };
    setSettings(nextSettings);
    startFreshRound(nextSettings, srsStore);
  };

  const handleResetAllSrs = () => {
    const empty: SrsStore = {};
    setSrsStore(empty);
    startFreshRound(settings, empty);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        dueCount={totalDueCount}
        onStartFreshQuiz={() => startFreshRound(settings, srsStore)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-9">
        {activeView === 'quiz' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <QuizStage
                questions={questions}
                currentIndex={currentIndex}
                history={history}
                streak={streak}
                settings={settings}
                srsStore={srsStore}
                srsSummary={srsSummary}
                roundLabel={roundLabel}
                onCommitAnswer={handleCommitAnswer}
                onAdjustLastRating={handleAdjustLastRating}
                onNextQuestion={handleNextQuestion}
                onRestartRound={() => startFreshRound(settings, srsStore)}
                onPracticeMissed={handlePracticeMissedFromSummary}
                onChangeInputLanguage={(lang) =>
                  handleUpdateSettings({ inputLanguage: lang })
                }
              />
            </div>

            <div className="lg:col-span-4">
              <SettingsPanel
                settings={settings}
                srsSummary={srsSummary}
                onUpdateSettings={handleUpdateSettings}
              />
            </div>
          </div>
        )}

        {activeView === 'chart' && (
          <GojuonChart
            speechSpeed={settings.speechSpeed}
            voiceGender={settings.voiceGender}
            srsStore={srsStore}
            onPracticeRow={handlePracticeRow}
          />
        )}

        {activeView === 'memory' && (
          <MemoryView
            srsStore={srsStore}
            speechSpeed={settings.speechSpeed}
            voiceGender={settings.voiceGender}
            onStartFocusedQuiz={handleStartFocusedQuiz}
            onResetAllSrs={handleResetAllSrs}
            onGoToQuiz={() => setActiveView('quiz')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>오십음 퀴즈 · 에빙하우스 망각곡선 복습</span>
          <span>학습 기록은 이 기기 브라우저에 자동 저장됩니다</span>
        </div>
      </footer>
    </div>
  );
}
