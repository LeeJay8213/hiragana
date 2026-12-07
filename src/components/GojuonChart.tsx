import { useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { KANA_LIST, KANA_ROWS } from '../data/kana';
import type {
  KanaChar,
  KanaRowId,
  SpeechSpeed,
  SrsStore,
  VoiceGender,
} from '../types';
import { speakKanaNative } from '../utils/speech';
import {
  formatRelativeDue,
  getStageLabel,
  isLongTermCard,
  isWeakCard,
  makeSrsKey,
} from '../utils/srs';

type ChartDisplayMode = 'hiragana' | 'katakana' | 'both';

interface GojuonChartProps {
  speechSpeed: SpeechSpeed;
  voiceGender: VoiceGender;
  srsStore: SrsStore;
  onPracticeRow: (rowId: KanaRowId) => void;
}

const VOWEL_HEADERS = [
  { romaji: 'a', hangul: '아' },
  { romaji: 'i', hangul: '이' },
  { romaji: 'u', hangul: '우' },
  { romaji: 'e', hangul: '에' },
  { romaji: 'o', hangul: '오' },
];

export function GojuonChart({
  speechSpeed,
  voiceGender,
  srsStore,
  onPracticeRow,
}: GojuonChartProps) {
  const [displayMode, setDisplayMode] = useState<ChartDisplayMode>('both');
  const [selectedKana, setSelectedKana] = useState<KanaChar>(KANA_LIST[0]);

  const handleSelectKana = (kana: KanaChar) => {
    setSelectedKana(kana);
    speakKanaNative(kana.id, voiceGender, speechSpeed);
  };

  const displayOptions: { value: ChartDisplayMode; label: string }[] = [
    { value: 'both', label: '함께 보기' },
    { value: 'hiragana', label: '히라가나' },
    { value: 'katakana', label: '카타카나' },
  ];

  const activeScriptForStatus: 'hiragana' | 'katakana' =
    displayMode === 'katakana' ? 'katakana' : 'hiragana';
  const selectedCard =
    srsStore[makeSrsKey(selectedKana.id, activeScriptForStatus)];

  return (
    <div className="space-y-6">
      {/* Header & Display Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            일본어 오십음도 (46자)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            문자를 누르면 일본어 발음이 바로 재생됩니다. 원하는 행만 골라 퀴즈로
            연습할 수도 있어요.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          {displayOptions.map((opt) => {
            const active = displayMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDisplayMode(opt.value)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Character Detail Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <div className="flex items-baseline gap-2.5 font-kana">
            <span className="text-4xl font-semibold text-slate-900" lang="ja">
              {selectedKana.hiragana}
            </span>
            <span className="text-2xl text-slate-400" lang="ja">
              {selectedKana.katakana}
            </span>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-base font-semibold text-slate-900">
              <span className="font-mono">{selectedKana.romaji}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{selectedKana.hangul}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-xs font-medium text-slate-500">
                {getStageLabel(selectedCard)}
                {selectedCard && selectedCard.lastReviewedAt > 0
                  ? ` (${formatRelativeDue(selectedCard.nextReviewAt)})`
                  : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedKana.note ??
                `입력 허용: ${selectedKana.romajiAccepted.join(', ')} / ${selectedKana.hangulAccepted.join(', ')}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              speakKanaNative(selectedKana.id, voiceGender, speechSpeed)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>발음 듣기</span>
          </button>
          <button
            type="button"
            onClick={() => onPracticeRow(selectedKana.row)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>이 행만 퀴즈 풀기</span>
          </button>
        </div>
      </div>

      {/* Main 10-Row Gojūon Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[540px]">
            {/* Column Headers */}
            <div className="grid grid-cols-[72px_repeat(5,1fr)_84px] items-center border-b border-slate-200 bg-slate-50/80 px-3 sm:px-5 py-2.5 text-xs font-medium text-slate-500">
              <span className="text-center">행</span>
              {VOWEL_HEADERS.map((col) => (
                <div key={col.romaji} className="text-center">
                  <span className="font-mono text-slate-700">{col.romaji}</span>
                  <span className="ml-1 text-slate-400">{col.hangul}</span>
                </div>
              ))}
              <span className="text-right pr-1">연습</span>
            </div>

            {/* 10 Rows */}
            <div className="divide-y divide-slate-100">
              {KANA_ROWS.map((row) => {
                const rowChars = KANA_LIST.filter((k) => k.row === row.id);
                const cols: (KanaChar | null)[] = [
                  null,
                  null,
                  null,
                  null,
                  null,
                ];
                rowChars.forEach((char) => {
                  cols[char.col] = char;
                });

                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-[72px_repeat(5,1fr)_84px] items-center px-3 sm:px-5 py-2 gap-1.5 sm:gap-2"
                  >
                    <div className="text-center">
                      <span className="text-xs font-semibold text-slate-700">
                        {row.label}
                      </span>
                    </div>

                    {cols.map((char, colIdx) => {
                      if (!char) {
                        return (
                          <div
                            key={`${row.id}-empty-${colIdx}`}
                            className="h-[74px] rounded-xl bg-slate-50/40"
                            aria-hidden="true"
                          />
                        );
                      }

                      const isSelected = selectedKana.id === char.id;
                      const card =
                        srsStore[makeSrsKey(char.id, activeScriptForStatus)];
                      const weak = isWeakCard(card);
                      const longTerm = isLongTermCard(card);

                      let cellStyle =
                        'bg-white border-slate-200/80 text-slate-900 hover:bg-slate-50 hover:border-slate-300';
                      if (isSelected) {
                        cellStyle =
                          'bg-indigo-50 border-indigo-400 text-indigo-950';
                      } else if (weak) {
                        cellStyle =
                          'bg-rose-50/50 border-rose-200 text-slate-900 hover:border-rose-300';
                      } else if (longTerm) {
                        cellStyle =
                          'bg-emerald-50/40 border-emerald-200/80 text-slate-900 hover:border-emerald-300';
                      }

                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => handleSelectKana(char)}
                          className={`relative h-[74px] rounded-xl border px-2 py-1.5 flex flex-col items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${cellStyle}`}
                        >
                          {displayMode === 'both' ? (
                            <div className="flex items-baseline gap-1.5 font-kana leading-none">
                              <span className="text-2xl font-semibold" lang="ja">
                                {char.hiragana}
                              </span>
                              <span className="text-base text-slate-400" lang="ja">
                                {char.katakana}
                              </span>
                            </div>
                          ) : (
                            <span
                              className="font-kana text-3xl font-semibold leading-none"
                              lang="ja"
                            >
                              {displayMode === 'hiragana'
                                ? char.hiragana
                                : char.katakana}
                            </span>
                          )}
                          <span className="mt-1.5 text-[11px] text-slate-500 leading-none">
                            <span className="font-mono">{char.romaji}</span>
                            {' · '}
                            {char.hangul}
                          </span>
                        </button>
                      );
                    })}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onPracticeRow(row.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        퀴즈
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
