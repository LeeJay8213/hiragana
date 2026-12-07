import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  AnswerHistoryItem,
  CardReason,
  HandwritingGradeResult,
  InputLanguage,
  QuizQuestion,
  QuizSettings,
  SrsCardState,
  SrsRating,
  SrsStore,
} from '../types';
import { gradeHandwritingLocally } from '../utils/handwriting';
import { evaluateTypedAnswer } from '../utils/quiz';
import {
  playFeedbackTone,
  prefetchKanaAudio,
  speakKanaNative,
  stopCurrentAudio,
} from '../utils/speech';
import {
  computeNextCardState,
  estimateRetentionPercent,
  formatIntervalKorean,
  formatRelativeDue,
  makeSrsKey,
  type ScopeSrsSummary,
} from '../utils/srs';
import {
  HandwritingCanvas,
  type HandwritingCanvasHandle,
} from './HandwritingCanvas';

interface QuizStageProps {
  questions: QuizQuestion[];
  currentIndex: number;
  history: AnswerHistoryItem[];
  streak: number;
  settings: QuizSettings;
  srsStore: SrsStore;
  srsSummary: ScopeSrsSummary;
  roundLabel: string | null;
  onCommitAnswer: (params: {
    question: QuizQuestion;
    isCorrect: boolean;
    userAnswer: string;
    rating: SrsRating;
  }) => { nextIntervalMs: number; queuedRetry: boolean };
  onAdjustLastRating: (rating: SrsRating) => void;
  onNextQuestion: () => void;
  onRestartRound: () => void;
  onPracticeMissed: (missedQuestions: QuizQuestion[]) => void;
  onChangeInputLanguage: (lang: InputLanguage) => void;
}

function getReasonText(
  reason: CardReason,
  card: SrsCardState | undefined
): string {
  if (reason === 'weak') {
    const retention = estimateRetentionPercent(card);
    return card && card.lastReviewedAt > 0
      ? `취약 집중 · 예상 기억률 ${retention}%`
      : '취약 집중';
  }
  if (reason === 'due') {
    const retention = estimateRetentionPercent(card);
    return `망각곡선 복습 · 예상 기억률 ${retention}%`;
  }
  if (reason === 'new') return '새 문자 학습';
  if (reason === 'ahead') {
    const retention = estimateRetentionPercent(card);
    return `미리 복습 · 예상 기억률 ${retention}%`;
  }
  return '무작위 출제';
}

export function QuizStage({
  questions,
  currentIndex,
  history,
  streak,
  settings,
  srsStore,
  srsSummary,
  roundLabel,
  onCommitAnswer,
  onAdjustLastRating,
  onNextQuestion,
  onRestartRound,
  onPracticeMissed,
  onChangeInputLanguage,
}: QuizStageProps) {
  const isFinished = questions.length > 0 && currentIndex >= questions.length;
  const currentQuestion = !isFinished ? questions[currentIndex] : null;

  const [answered, setAnswered] = useState<{
    isCorrect: boolean;
    userAnswer: string;
    selectedChoiceIndex?: number;
    rating: SrsRating;
    nextIntervalMs: number;
    queuedRetry: boolean;
    prevCardSnapshot: SrsCardState | undefined;
    handwritingResult?: HandwritingGradeResult;
  } | null>(null);
  const [typedValue, setTypedValue] = useState('');
  const [languageHint, setLanguageHint] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing'>(
    'idle'
  );
  const [lastPlayedVoice, setLastPlayedVoice] = useState<
    'female' | 'male' | null
  >(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [showListenHint, setShowListenHint] = useState(false);

  // Handwriting mode states
  const canvasRef = useRef<HandwritingCanvasHandle>(null);
  const [strokeCount, setStrokeCount] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  const triggerSpeak = (kanaId: string, seedKey?: string) => {
    setAudioError(null);
    speakKanaNative(kanaId, settings.voiceGender, settings.speechSpeed, {
      seedKey,
      onLoading: () => setAudioStatus('loading'),
      onStart: (resolvedVoice) => {
        setAudioStatus('playing');
        setLastPlayedVoice(resolvedVoice);
      },
      onEnd: () => setAudioStatus('idle'),
      onError: (msg) => {
        setAudioStatus('idle');
        setAudioError(msg);
      },
    });
  };

  // Prefetch next 2 questions' native Japanese audio in the background for instant transitions
  useEffect(() => {
    if (isFinished) return;
    for (let offset = 1; offset <= 2; offset++) {
      const upcoming = questions[currentIndex + offset];
      if (upcoming) {
        prefetchKanaAudio(
          upcoming.kana.id,
          settings.voiceGender,
          upcoming.id
        );
      }
    }
  }, [currentIndex, isFinished, questions, settings.voiceGender]);

  // Reset per-question state and auto-play native Japanese audio in listening & drawing modes
  useEffect(() => {
    stopCurrentAudio();
    setAnswered(null);
    setTypedValue('');
    setLanguageHint(null);
    setShowListenHint(false);
    setAudioError(null);
    setAudioStatus('idle');
    setLastPlayedVoice(null);
    setStrokeCount(0);
    canvasRef.current?.clear();

    if (!currentQuestion) return;

    if (settings.quizMode === 'see-type') {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else {
      const timer = window.setTimeout(() => {
        triggerSpeak(currentQuestion.kana.id, currentQuestion.id);
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [
    currentQuestion?.id,
    settings.quizMode,
    settings.speechSpeed,
    settings.voiceGender,
  ]);

  const submitResult = (
    isCorrect: boolean,
    userAnswer: string,
    extra?: {
      selectedChoiceIndex?: number;
      handwritingResult?: HandwritingGradeResult;
    }
  ) => {
    if (!currentQuestion || answered) return;
    const defaultRating: SrsRating = isCorrect ? 'good' : 'again';
    const prevCardSnapshot =
      srsStore[makeSrsKey(currentQuestion.kana.id, currentQuestion.script)];

    const { nextIntervalMs, queuedRetry } = onCommitAnswer({
      question: currentQuestion,
      isCorrect,
      userAnswer,
      rating: defaultRating,
    });

    setAnswered({
      isCorrect,
      userAnswer,
      selectedChoiceIndex: extra?.selectedChoiceIndex,
      rating: defaultRating,
      nextIntervalMs,
      queuedRetry,
      prevCardSnapshot,
      handwritingResult: extra?.handwritingResult,
    });
    setLanguageHint(null);

    if (settings.soundEffects) {
      playFeedbackTone(isCorrect ? 'correct' : 'wrong');
    }

    if (settings.quizMode === 'see-type') {
      window.setTimeout(() => {
        triggerSpeak(currentQuestion.kana.id, currentQuestion.id);
      }, 140);
    }
  };

  const handleChoiceSelect = (choiceIndex: number) => {
    if (!currentQuestion || answered) return;
    const choice = currentQuestion.choices[choiceIndex];
    if (!choice) return;
    const isCorrect = choice.kana.id === currentQuestion.kana.id;
    submitResult(isCorrect, choice.displayChar, {
      selectedChoiceIndex: choiceIndex,
    });
  };

  const handleTypingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || answered) return;
    const trimmed = typedValue.trim();
    if (!trimmed) return;

    const result = evaluateTypedAnswer(
      trimmed,
      currentQuestion.kana,
      settings.inputLanguage
    );

    if (result.status === 'wrong-language-hint') {
      setLanguageHint(result.hintMessage ?? null);
      return;
    }

    submitResult(result.status === 'correct', trimmed);
  };

  const handleGradeDrawing = () => {
    if (!currentQuestion || answered) return;
    if (!canvasRef.current?.hasStrokes()) return;

    const strokes = canvasRef.current.getStrokes();
    const result = gradeHandwritingLocally({
      strokes,
      targetChar: currentQuestion.displayChar,
      script: currentQuestion.script,
    });

    submitResult(
      result.isCorrect,
      result.recognizedChar
        ? `손글씨 (${result.recognizedChar})`
        : '손글씨 제출',
      { handwritingResult: result }
    );
  };

  const handleOverrideHandwritingCorrect = () => {
    if (!answered || answered.isCorrect || !answered.handwritingResult) return;
    onAdjustLastRating('good');
    onNextQuestion();
  };

  const handleOverrideHandwritingWrong = () => {
    if (!answered || !answered.isCorrect || !answered.handwritingResult) return;
    onAdjustLastRating('again');
    onNextQuestion();
  };

  const handleGiveUp = () => {
    if (!currentQuestion || answered) return;
    submitResult(false, '건너뜀');
  };

  const handlePickConfidenceAndAdvance = (rating: 'hard' | 'good' | 'easy') => {
    if (!answered || !answered.isCorrect) return;
    if (rating !== answered.rating) {
      onAdjustLastRating(rating);
    }
    onNextQuestion();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFinished || !currentQuestion) return;
      if (e.isComposing) return;

      const targetTag = (e.target as HTMLElement | null)?.tagName;
      const isInputFocused = targetTag === 'INPUT' || targetTag === 'TEXTAREA';

      if (answered && e.key === 'Enter') {
        e.preventDefault();
        onNextQuestion();
        return;
      }

      if (
        (settings.quizMode === 'listen-choose' ||
          settings.quizMode === 'draw-kana') &&
        !isInputFocused
      ) {
        if (e.key === ' ' || e.key.toLowerCase() === 'r') {
          e.preventDefault();
          triggerSpeak(currentQuestion.kana.id, currentQuestion.id);
          return;
        }
        if (
          settings.quizMode === 'listen-choose' &&
          !answered &&
          ['1', '2', '3', '4'].includes(e.key)
        ) {
          e.preventDefault();
          handleChoiceSelect(Number(e.key) - 1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    answered,
    currentQuestion,
    isFinished,
    settings.quizMode,
    settings.speechSpeed,
    settings.voiceGender,
  ]);

  const correctCount = history.filter((h) => h.isCorrect).length;
  const totalCount = questions.length;
  const progressRatio =
    totalCount > 0 ? Math.min(history.length / totalCount, 1) : 0;

  const modeLabel =
    settings.quizMode === 'listen-choose'
      ? '듣고 고르기'
      : settings.quizMode === 'see-type'
        ? '보고 입력하기'
        : '손글씨 쓰기';
  const scriptLabel =
    settings.scriptMode === 'hiragana'
      ? '히라가나'
      : settings.scriptMode === 'katakana'
        ? '카타카나'
        : '혼합';

  // Summary view when round finishes
  if (isFinished) {
    const accuracy =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const missedMap = new Map<string, AnswerHistoryItem>();
    for (const item of history) {
      if (!item.isCorrect) {
        missedMap.set(
          makeSrsKey(item.question.kana.id, item.question.script),
          item
        );
      }
    }
    const missedItems = Array.from(missedMap.values());

    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pb-4 border-b border-slate-100">
          <span>{roundLabel ? `${roundLabel} 완료` : '라운드 완료'}</span>
          <span>
            {scriptLabel} · {modeLabel}
          </span>
        </div>

        <div className="py-7 text-center">
          <p className="text-sm font-medium text-slate-500 mb-2">
            이번 라운드 정답률
          </p>
          <div className="flex items-baseline justify-center gap-3">
            <span className="text-5xl sm:text-6xl font-bold tracking-tight text-slate-900 tabular-nums">
              {accuracy}%
            </span>
            <span className="text-lg font-medium text-slate-500 tabular-nums">
              ({correctCount} / {totalCount})
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span>
              지금 복습 필요{' '}
              <strong className="font-semibold text-indigo-700">
                {srsSummary.dueNow}자
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>단기 학습 {srsSummary.learningCount}자</span>
            <span aria-hidden="true">·</span>
            <span>장기 기억 {srsSummary.longTermCount}자</span>
            {srsSummary.dueNow === 0 && srsSummary.nextUpcomingAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  다음 권장 복습{' '}
                  <strong className="font-semibold text-slate-700">
                    {formatRelativeDue(srsSummary.nextUpcomingAt)}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        {missedItems.length > 0 && (
          <div className="border-t border-slate-100 pt-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              틀린 문자 ({missedItems.length}개 · 다음 라운드에 우선 출제됨)
            </h3>
            <div className="divide-y divide-slate-100">
              {missedItems.map((item) => {
                const { kana, script, displayChar } = item.question;
                const counterpart =
                  script === 'hiragana' ? kana.katakana : kana.hiragana;
                return (
                  <div
                    key={item.question.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="font-kana text-3xl font-semibold text-slate-900 w-10 text-center shrink-0">
                        {displayChar}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span className="font-mono">{kana.romaji}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span>{kana.hangul}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-kana text-slate-500">
                            {counterpart}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          내 답: {item.userAnswer} · 다음 복습: 1분 뒤
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerSpeak(kana.id, item.question.id)}
                      aria-label={`${kana.hangul} 발음 듣기`}
                      className="p-2.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3">
          {missedItems.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPracticeMissed(missedItems.map((item) => item.question))
              }
              className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap"
            >
              틀린 문자만 다시 풀기 ({missedItems.length})
            </button>
          )}
          <button
            type="button"
            onClick={onRestartRound}
            className={`inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              missedItems.length > 0
                ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                : 'text-white bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>
              {srsSummary.dueNow > 0
                ? `복습 이어서 풀기 (${srsSummary.dueNow}자 대기)`
                : '다음 세트 바로 풀기'}
            </span>
          </button>
        </div>
      </section>
    );
  }

  if (!currentQuestion) {
    return null;
  }

  const currentCardState =
    srsStore[makeSrsKey(currentQuestion.kana.id, currentQuestion.script)];
  const reasonText = getReasonText(
    currentQuestion.reason,
    answered ? answered.prevCardSnapshot : currentCardState
  );

  const hardPreviewMs = answered?.isCorrect
    ? computeNextCardState(
        answered.prevCardSnapshot,
        currentQuestion.kana.id,
        currentQuestion.script,
        'hard'
      ).intervalMs
    : 0;
  const goodPreviewMs = answered?.isCorrect
    ? computeNextCardState(
        answered.prevCardSnapshot,
        currentQuestion.kana.id,
        currentQuestion.script,
        'good'
      ).intervalMs
    : 0;
  const easyPreviewMs = answered?.isCorrect
    ? computeNextCardState(
        answered.prevCardSnapshot,
        currentQuestion.kana.id,
        currentQuestion.script,
        'easy'
      ).intervalMs
    : 0;

  const counterpartChar =
    currentQuestion.script === 'hiragana'
      ? currentQuestion.kana.katakana
      : currentQuestion.kana.hiragana;

  const placeholderText =
    settings.inputLanguage === 'romaji'
      ? '영어(로마자) 발음 입력'
      : settings.inputLanguage === 'hangul'
        ? '한글 발음 입력'
        : '영어 또는 한글 발음 입력';

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-10 flex flex-col justify-between min-h-[540px] sm:min-h-[570px]">
      {/* Top Progress Strip */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-500 tabular-nums">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">
              문제 {currentIndex + 1} / {totalCount}
            </span>
            <span aria-hidden="true">·</span>
            <span>정답 {correctCount}</span>
            {streak >= 2 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-700 font-medium">
                  {streak}연속
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{roundLabel ?? reasonText}</span>
          </div>
        </div>

        {/* Hairline Progress Bar */}
        <div
          className="mt-3 h-1 w-full bg-slate-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(progressRatio * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-indigo-600 origin-left transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>

      {/* Center Interactive Question Stage */}
      <div className="py-6 sm:py-8 flex-1 flex flex-col items-center justify-center">
        {settings.quizMode === 'listen-choose' && (
          <div className="w-full max-w-lg flex flex-col items-center">
            <p className="text-xs font-medium text-slate-500 mb-5">
              {currentQuestion.script === 'hiragana'
                ? '히라가나'
                : '카타카나'}{' '}
              · 원어민 발음을 듣고 알맞은 문자를 고르세요
            </p>

            {/* Primary Native Audio Trigger */}
            <div className="flex flex-col items-center gap-2.5 mb-7 sm:mb-8">
              <button
                type="button"
                onClick={() =>
                  triggerSpeak(currentQuestion.kana.id, currentQuestion.id)
                }
                className={`inline-flex items-center justify-center gap-3 px-7 py-4 min-h-[60px] rounded-2xl text-base font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  audioStatus === 'playing'
                    ? 'bg-indigo-700 text-white scale-[0.99]'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98]'
                }`}
              >
                {audioStatus === 'loading' ? (
                  <Loader2
                    className="w-5 h-5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Volume2
                    className={`w-5 h-5 ${
                      audioStatus === 'playing' ? 'animate-pulse' : ''
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {audioStatus === 'loading'
                    ? '음성 준비 중...'
                    : audioStatus === 'playing'
                      ? '재생 중...'
                      : '발음 듣기'}
                </span>
                <span className="text-xs font-mono text-indigo-200 hidden sm:inline">
                  Space
                </span>
              </button>

              {settings.voiceGender === 'mixed' && lastPlayedVoice && (
                <span className="text-[11px] text-slate-400">
                  {lastPlayedVoice === 'female' ? '원어민 여성' : '원어민 남성'}
                </span>
              )}

              {audioError && (
                <p className="text-xs text-rose-600 text-center max-w-sm">
                  {audioError}
                </p>
              )}

              {!answered && (
                <button
                  type="button"
                  onClick={() => setShowListenHint((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 transition-colors py-1 ${
                    showListenHint
                      ? 'text-lg font-bold text-slate-900'
                      : 'text-xs text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Eye
                    className={
                      showListenHint ? 'w-4 h-4 text-slate-400' : 'w-3.5 h-3.5'
                    }
                    aria-hidden="true"
                  />
                  {showListenHint ? (
                    <span>
                      <span className="font-mono">
                        {currentQuestion.kana.romaji}
                      </span>{' '}
                      <span>({currentQuestion.kana.hangul})</span>
                    </span>
                  ) : (
                    <span>발음 힌트 보기</span>
                  )}
                </button>
              )}
            </div>

            {/* 2x2 Choice Grid */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full">
              {currentQuestion.choices.map((choice, idx) => {
                const isTarget = choice.kana.id === currentQuestion.kana.id;
                const isSelected = answered?.selectedChoiceIndex === idx;

                let stateClasses =
                  'bg-slate-50/70 border-slate-200 text-slate-900 hover:bg-indigo-50/60 hover:border-indigo-300';
                if (answered) {
                  if (isTarget) {
                    stateClasses =
                      'bg-emerald-50 border-emerald-500 text-emerald-950';
                  } else if (isSelected) {
                    stateClasses =
                      'bg-rose-50 border-rose-500 text-rose-950';
                  } else {
                    stateClasses =
                      'bg-slate-50/40 border-slate-200 text-slate-400 opacity-65';
                  }
                }

                return (
                  <button
                    key={`${choice.kana.id}-${choice.script}`}
                    type="button"
                    disabled={Boolean(answered)}
                    onClick={() => handleChoiceSelect(idx)}
                    className={`relative min-h-[108px] sm:min-h-[124px] px-4 py-4 rounded-xl border transition-all duration-150 flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${stateClasses}`}
                  >
                    <span className="absolute top-2.5 left-3 text-xs font-mono text-slate-400 tabular-nums">
                      {idx + 1}
                    </span>

                    {answered && isTarget && (
                      <span className="absolute top-2.5 right-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>정답</span>
                      </span>
                    )}
                    {answered && isSelected && !isTarget && (
                      <span className="absolute top-2.5 right-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>선택</span>
                      </span>
                    )}

                    <span className="font-kana text-5xl sm:text-6xl font-semibold leading-none">
                      {choice.displayChar}
                    </span>

                    {answered && (
                      <span className="mt-2.5 text-xs font-medium text-slate-600 tabular-nums">
                        <span className="font-mono">{choice.kana.romaji}</span>
                        {' · '}
                        {choice.kana.hangul}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {settings.quizMode === 'see-type' && (
          <div className="w-full max-w-md flex flex-col items-center">
            <p className="text-xs font-medium text-slate-500 mb-4">
              {currentQuestion.script === 'hiragana'
                ? '히라가나'
                : '카타카나'}{' '}
              · 문자를 보고 발음을 입력하세요
            </p>

            {/* Giant Focal Kana Glyph */}
            <div className="my-2 sm:my-4 flex flex-col items-center">
              <div
                className="font-kana text-[6.5rem] sm:text-[8rem] leading-none font-semibold text-slate-900 select-none"
                lang="ja"
              >
                {currentQuestion.displayChar}
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerSpeak(currentQuestion.kana.id, currentQuestion.id)
                }
                className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
              >
                {audioStatus === 'loading' ? (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>원어민 발음 듣기</span>
              </button>
              {audioError && (
                <p className="text-xs text-rose-600 mt-1">{audioError}</p>
              )}
            </div>

            {/* Typing Form */}
            <form
              onSubmit={handleTypingSubmit}
              autoComplete="off"
              className="mt-6 w-full flex flex-col gap-3"
            >
              <label htmlFor="kana-answer-input" className="sr-only">
                발음 입력
              </label>
              <input
                ref={inputRef}
                id="kana-answer-input"
                name={`kana-answer-${currentQuestion.id}`}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
                disabled={Boolean(answered)}
                value={typedValue}
                onChange={(e) => {
                  setTypedValue(e.target.value);
                  if (languageHint) setLanguageHint(null);
                }}
                placeholder={placeholderText}
                className={`w-full h-13 px-4 text-center text-lg sm:text-xl font-medium rounded-xl border transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                  answered
                    ? answered.isCorrect
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                      : 'bg-rose-50 border-rose-500 text-rose-950'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-indigo-600'
                }`}
              />

              {languageHint && !answered && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                  <span>{languageHint}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeInputLanguage('both');
                      setLanguageHint(null);
                      inputRef.current?.focus();
                    }}
                    className="font-semibold underline underline-offset-2 text-amber-900 whitespace-nowrap"
                  >
                    둘 다 허용으로 변경
                  </button>
                </div>
              )}

              {!answered && (
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={!typedValue.trim()}
                    className="flex-1 min-h-[44px] px-5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                  >
                    확인 (Enter)
                  </button>
                  <button
                    type="button"
                    onClick={handleGiveUp}
                    className="min-h-[44px] px-4 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                  >
                    모르겠어요
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {settings.quizMode === 'draw-kana' && (
          <div className="w-full max-w-md flex flex-col items-center">
            <p className="text-xs font-medium text-slate-500 mb-3.5">
              {currentQuestion.script === 'hiragana'
                ? '히라가나'
                : '카타카나'}{' '}
              · 원어민 발음을 듣고 손가락으로 써보세요
            </p>

            {/* Primary Audio Trigger & Tap-to-Reveal Pronunciation Hint */}
            <div className="mb-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerSpeak(currentQuestion.kana.id, currentQuestion.id)
                }
                aria-label="원어민 발음 듣기"
                className={`inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] rounded-xl text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  audioStatus === 'playing'
                    ? 'bg-indigo-700 text-white scale-[0.99]'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98]'
                }`}
              >
                {audioStatus === 'loading' ? (
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Volume2
                    className={`w-4 h-4 ${
                      audioStatus === 'playing' ? 'animate-pulse' : ''
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {audioStatus === 'loading'
                    ? '음성 준비 중...'
                    : audioStatus === 'playing'
                      ? '재생 중...'
                      : '발음 듣기'}
                </span>
                <span className="text-xs font-mono text-indigo-200 hidden sm:inline">
                  Space
                </span>
              </button>

              {settings.voiceGender === 'mixed' && lastPlayedVoice && (
                <span className="text-[11px] text-slate-400">
                  {lastPlayedVoice === 'female' ? '원어민 여성' : '원어민 남성'}
                </span>
              )}

              {!answered ? (
                <button
                  type="button"
                  onClick={() => setShowListenHint((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 transition-colors py-1 ${
                    showListenHint
                      ? 'text-lg font-bold text-slate-900'
                      : 'text-xs text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Eye
                    className={
                      showListenHint ? 'w-4 h-4 text-slate-400' : 'w-3.5 h-3.5'
                    }
                    aria-hidden="true"
                  />
                  {showListenHint ? (
                    <span>
                      <span className="font-mono">
                        {currentQuestion.kana.romaji}
                      </span>{' '}
                      <span>({currentQuestion.kana.hangul})</span>
                    </span>
                  ) : (
                    <span>발음 힌트 보기</span>
                  )}
                </button>
              ) : (
                <div className="flex items-baseline gap-1.5 py-0.5 text-lg font-bold text-slate-900">
                  <span className="font-mono">
                    {currentQuestion.kana.romaji}
                  </span>
                  <span>({currentQuestion.kana.hangul})</span>
                </div>
              )}
            </div>

            {audioError && (
              <p className="text-xs text-rose-600 mb-3 text-center">
                {audioError}
              </p>
            )}

            {/* Touch-friendly Finger Writing Canvas */}
            <HandwritingCanvas
              ref={canvasRef}
              targetChar={currentQuestion.displayChar}
              disabled={Boolean(answered)}
              showAnswerOverlay={Boolean(answered)}
              isCorrectOverlay={answered?.isCorrect}
              onStrokesChange={setStrokeCount}
            />

            {!answered && (
              <div className="mt-4 w-full max-w-[296px] flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={strokeCount === 0}
                  onClick={handleGradeDrawing}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                >
                  <span>채점하기</span>
                </button>
                <button
                  type="button"
                  onClick={handleGiveUp}
                  className="min-h-[44px] px-4 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                >
                  정답 보기
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Feedback & Anki-style Next Controls */}
      <div className="pt-5 border-t border-slate-100 min-h-[82px] flex flex-col gap-3">
        {answered ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                {answered.isCorrect ? (
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span
                      className={`font-semibold ${
                        answered.isCorrect
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {answered.isCorrect ? '정답' : '오답'}
                    </span>
                    {answered.handwritingResult && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs font-medium text-slate-600 tabular-nums">
                          일치도 {answered.handwritingResult.similarityScore}%
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-kana text-base font-semibold text-slate-900">
                      {currentQuestion.displayChar}
                    </span>
                    <span className="text-slate-500 text-xs font-kana">
                      (짝: {counterpartChar})
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {currentQuestion.kana.romaji}
                    </span>
                    <span className="text-slate-700 font-medium">
                      {currentQuestion.kana.hangul}
                    </span>
                  </div>
                  {answered.handwritingResult?.feedback && (
                    <p className="text-xs text-slate-700 mt-0.5">
                      {answered.handwritingResult.feedback}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-0.5">
                    {answered.isCorrect
                      ? `망각곡선 예약: ${formatIntervalKorean(answered.nextIntervalMs)}`
                      : answered.queuedRetry
                        ? '1분 뒤 재복습 · 이번 라운드 안에서 한 번 더 출제됩니다'
                        : '다음 복습: 1분 뒤 (취약 문자로 우선 출제)'}
                    {currentQuestion.kana.note
                      ? ` · ${currentQuestion.kana.note}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() =>
                    triggerSpeak(currentQuestion.kana.id, currentQuestion.id)
                  }
                  aria-label="발음 다시 듣기"
                  className="p-2.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                </button>
                {answered.isCorrect && answered.handwritingResult && (
                  <button
                    type="button"
                    onClick={handleOverrideHandwritingWrong}
                    className="px-3 min-h-[44px] text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    오답으로 처리
                  </button>
                )}
                {!answered.isCorrect && (
                  <>
                    {answered.handwritingResult && (
                      <button
                        type="button"
                        onClick={handleOverrideHandwritingCorrect}
                        className="px-3 min-h-[44px] text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        맞음으로 인정
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onNextQuestion}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>
                        {currentIndex + 1 >= totalCount
                          ? '결과 보기'
                          : '다음 문제'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {answered.isCorrect && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handlePickConfidenceAndAdvance('hard')}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-center transition-colors"
                >
                  <span className="block text-xs font-semibold text-slate-800">
                    애매함
                  </span>
                  <span className="block text-[11px] text-slate-500 tabular-nums">
                    {formatIntervalKorean(hardPreviewMs)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePickConfidenceAndAdvance('good')}
                  className="min-h-[44px] px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-center transition-colors"
                >
                  <span className="block text-xs font-semibold text-white">
                    {currentIndex + 1 >= totalCount
                      ? '알맞음 · 결과'
                      : '알맞음 · 다음'}
                  </span>
                  <span className="block text-[11px] text-slate-300 tabular-nums">
                    {formatIntervalKorean(goodPreviewMs)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePickConfidenceAndAdvance('easy')}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-center transition-colors"
                >
                  <span className="block text-xs font-semibold text-slate-800">
                    완벽함
                  </span>
                  <span className="block text-[11px] text-slate-500 tabular-nums">
                    {formatIntervalKorean(easyPreviewMs)}
                  </span>
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="w-full my-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {settings.quizMode === 'listen-choose'
                ? '단축키: Space(다시 듣기) · 1~4(보기) · Enter(다음)'
                : settings.quizMode === 'see-type'
                  ? '단축키: Enter(제출 / 다음)'
                  : '손가락으로 직접 쓰고 채점하기를 누르세요'}
            </span>
            <span>
              {settings.orderMode === 'srs'
                ? '에빙하우스 망각곡선 주기 적용 중'
                : '무작위 출제 모드'}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
