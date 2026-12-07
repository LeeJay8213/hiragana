import { useState } from 'react';
import { Play, RotateCcw, Volume2 } from 'lucide-react';
import { KANA_LIST } from '../data/kana';
import type { KanaChar, SpeechSpeed, SrsStore, VoiceGender } from '../types';
import { speakKanaNative } from '../utils/speech';
import {
  estimateRetentionPercent,
  formatRelativeDue,
  getStageLabel,
  isLongTermCard,
  isWeakCard,
  makeSrsKey,
} from '../utils/srs';

type MemoryFilter = 'all' | 'due' | 'weak' | 'longterm' | 'new';

interface MemoryViewProps {
  srsStore: SrsStore;
  speechSpeed: SpeechSpeed;
  voiceGender: VoiceGender;
  onStartFocusedQuiz: (
    items: { kana: KanaChar; script: 'hiragana' | 'katakana' }[],
    label: string
  ) => void;
  onResetAllSrs: () => void;
  onGoToQuiz: () => void;
}

export function MemoryView({
  srsStore,
  speechSpeed,
  voiceGender,
  onStartFocusedQuiz,
  onResetAllSrs,
  onGoToQuiz,
}: MemoryViewProps) {
  const [scriptTab, setScriptTab] = useState<'hiragana' | 'katakana'>('hiragana');
  const [filter, setFilter] = useState<MemoryFilter>('all');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const now = Date.now();

  const entries = KANA_LIST.map((kana) => {
    const key = makeSrsKey(kana.id, scriptTab);
    const card = srsStore[key];
    const isUnseen = !card || card.lastReviewedAt === 0;
    const isDue = !isUnseen && card.nextReviewAt <= now;
    const weak = isWeakCard(card);
    const longTerm = isLongTermCard(card);
    const retention = estimateRetentionPercent(card, now);

    return {
      kana,
      script: scriptTab,
      card,
      isUnseen,
      isDue,
      weak,
      longTerm,
      retention,
    };
  });

  const dueEntries = entries.filter((e) => e.isDue);
  const weakEntries = entries.filter((e) => e.weak);
  const learningEntries = entries.filter((e) => !e.isUnseen && !e.longTerm);
  const longTermEntries = entries.filter((e) => e.longTerm);
  const newEntries = entries.filter((e) => e.isUnseen);

  const filteredEntries = entries
    .filter((e) => {
      if (filter === 'due') return e.isDue;
      if (filter === 'weak') return e.weak;
      if (filter === 'longterm') return e.longTerm;
      if (filter === 'new') return e.isUnseen;
      return true;
    })
    .sort((a, b) => {
      // Weak & due first, then lowest retention, then unseen
      const score = (item: typeof a) => {
        if (item.weak && item.isDue) return 0;
        if (item.isDue) return 1;
        if (item.weak) return 2;
        if (!item.isUnseen) return 3;
        return 4;
      };
      const diff = score(a) - score(b);
      if (diff !== 0) return diff;
      return a.retention - b.retention;
    });

  const hasAnyProgress = Object.keys(srsStore).length > 0;

  const filterTabs: { id: MemoryFilter; label: string; count: number }[] = [
    { id: 'all', label: '전체', count: entries.length },
    { id: 'due', label: '지금 복습', count: dueEntries.length },
    { id: 'weak', label: '취약 문자', count: weakEntries.length },
    { id: 'longterm', label: '장기 기억', count: longTermEntries.length },
    { id: 'new', label: '미학습', count: newEntries.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            에빙하우스 기억 현황
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            문자별 예상 기억률과 다음 복습 주기를 확인하고, 취약한 문자만 모아
            집중 연습할 수 있습니다.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setScriptTab('hiragana')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              scriptTab === 'hiragana'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            히라가나
          </button>
          <button
            type="button"
            onClick={() => setScriptTab('katakana')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              scriptTab === 'katakana'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            카타카나
          </button>
        </div>
      </div>

      {/* 4-Metric Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        <div className="p-5">
          <span className="block text-xs font-medium text-slate-500">
            지금 복습 필요
          </span>
          <span className="mt-1.5 block text-2xl font-bold text-indigo-700 tabular-nums">
            {dueEntries.length}자
          </span>
        </div>
        <div className="p-5">
          <span className="block text-xs font-medium text-slate-500">
            취약 문자
          </span>
          <span className="mt-1.5 block text-2xl font-bold text-rose-700 tabular-nums">
            {weakEntries.length}자
          </span>
        </div>
        <div className="p-5">
          <span className="block text-xs font-medium text-slate-500">
            단기 학습 중
          </span>
          <span className="mt-1.5 block text-2xl font-bold text-slate-900 tabular-nums">
            {learningEntries.length}자
          </span>
        </div>
        <div className="p-5">
          <span className="block text-xs font-medium text-slate-500">
            장기 기억 (1일+)
          </span>
          <span className="mt-1.5 block text-2xl font-bold text-emerald-700 tabular-nums">
            {longTermEntries.length}자
          </span>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dueEntries.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onStartFocusedQuiz(
                  dueEntries.map((e) => ({ kana: e.kana, script: e.script })),
                  `${scriptTab === 'hiragana' ? '히라가나' : '카타카나'} 지금 복습`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>복습 대기 {dueEntries.length}자 풀기</span>
            </button>
          )}
          {weakEntries.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onStartFocusedQuiz(
                  weakEntries.map((e) => ({ kana: e.kana, script: e.script })),
                  `${scriptTab === 'hiragana' ? '히라가나' : '카타카나'} 취약 집중`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>취약 {weakEntries.length}자 집중</span>
            </button>
          )}

          {hasAnyProgress &&
            (confirmingReset ? (
              <div className="inline-flex items-center gap-1.5 text-xs">
                <span className="text-slate-600">초기화할까요?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllSrs();
                    setConfirmingReset(false);
                  }}
                  className="px-2.5 py-1.5 font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md"
                >
                  확인
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-2.5 py-1.5 font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  취소
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>기록 초기화</span>
              </button>
            ))}
        </div>
      </div>

      {/* Character Memory Table */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            해당 조건에 맞는 문자가 없습니다
          </p>
          <p className="text-xs text-slate-500 mt-1">
            퀴즈를 풀면 에빙하우스 망각곡선 기록이 자동으로 쌓입니다.
          </p>
          <button
            type="button"
            onClick={onGoToQuiz}
            className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
          >
            퀴즈 풀러 가기
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-6 py-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between text-xs font-medium text-slate-500">
            <span>문자 · 발음 · 단계</span>
            <span>예상 기억률 · 다음 복습</span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredEntries.map((entry) => {
              const char =
                entry.script === 'hiragana'
                  ? entry.kana.hiragana
                  : entry.kana.katakana;
              const stageLabel = getStageLabel(entry.card);
              const dueText = entry.isUnseen
                ? '미학습'
                : formatRelativeDue(entry.card!.nextReviewAt, now);

              const barColor = entry.weak
                ? 'bg-rose-500'
                : entry.longTerm
                  ? 'bg-emerald-500'
                  : 'bg-indigo-500';

              return (
                <div
                  key={`${entry.kana.id}-${entry.script}`}
                  className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className="font-kana text-3xl font-semibold text-slate-900 w-10 text-center shrink-0"
                      lang="ja"
                    >
                      {char}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-mono font-semibold text-slate-900">
                          {entry.kana.romaji}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-slate-900">
                          {entry.kana.hangul}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            entry.weak
                              ? 'text-rose-700'
                              : entry.longTerm
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {stageLabel}
                        </span>
                      </div>
                      {!entry.isUnseen && entry.card && (
                        <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          정답 {entry.card.correctCount} · 오답{' '}
                          {entry.card.wrongCount}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    {!entry.isUnseen && (
                      <div className="hidden sm:flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full`}
                            style={{ width: `${entry.retention}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-slate-600 w-9 text-right tabular-nums">
                          {entry.retention}%
                        </span>
                      </div>
                    )}

                    <span
                      className={`text-xs font-medium min-w-[60px] text-right tabular-nums ${
                        entry.isDue
                          ? 'text-indigo-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {dueText}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        speakKanaNative(entry.kana.id, voiceGender, speechSpeed)
                      }
                      aria-label={`${entry.kana.hangul} 발음 듣기`}
                      className="p-2 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
