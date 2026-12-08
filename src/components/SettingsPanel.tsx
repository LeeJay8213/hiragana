import { Volume2, VolumeX } from 'lucide-react';
import { KANA_FONTS } from '../data/fonts';
import { ALL_ROW_IDS, KANA_LIST, KANA_ROWS } from '../data/kana';
import type {
  InputLanguage,
  KanaRowId,
  QuestionCountOption,
  QuizMode,
  QuizOrderMode,
  QuizSettings,
  ScriptMode,
  SpeechSpeed,
  VoiceGender,
} from '../types';
import { formatRelativeDue, type ScopeSrsSummary } from '../utils/srs';

interface SettingsPanelProps {
  settings: QuizSettings;
  srsSummary: ScopeSrsSummary;
  onUpdateSettings: (patch: Partial<QuizSettings>) => void;
}

export function SettingsPanel({
  settings,
  srsSummary,
  onUpdateSettings,
}: SettingsPanelProps) {
  const selectedCharCount = KANA_LIST.filter((k) =>
    settings.selectedRows.includes(k.row)
  ).length;

  const toggleRow = (rowId: KanaRowId) => {
    const exists = settings.selectedRows.includes(rowId);
    if (exists) {
      if (settings.selectedRows.length <= 1) return;
      onUpdateSettings({
        selectedRows: settings.selectedRows.filter((id) => id !== rowId),
      });
    } else {
      onUpdateSettings({
        selectedRows: [...settings.selectedRows, rowId],
      });
    }
  };

  const applyRowPreset = (preset: 'all' | 'first5' | 'last5') => {
    if (preset === 'all') {
      onUpdateSettings({ selectedRows: [...ALL_ROW_IDS] });
    } else if (preset === 'first5') {
      onUpdateSettings({ selectedRows: ['a', 'ka', 'sa', 'ta', 'na'] });
    } else {
      onUpdateSettings({ selectedRows: ['ha', 'ma', 'ya', 'ra', 'wa'] });
    }
  };

  const orderModes: { value: QuizOrderMode; label: string }[] = [
    { value: 'srs', label: '망각곡선 추천' },
    { value: 'random', label: '무작위' },
  ];

  const quizModes: { value: QuizMode; label: string }[] = [
    { value: 'listen-choose', label: '듣고 고르기' },
    { value: 'see-type', label: '보고 입력' },
    { value: 'draw-kana', label: '손글씨 쓰기' },
  ];

  const inputLanguages: { value: InputLanguage; label: string }[] = [
    { value: 'both', label: '둘 다' },
    { value: 'romaji', label: '영어(로마자)' },
    { value: 'hangul', label: '한글' },
  ];

  const scriptModes: { value: ScriptMode; label: string }[] = [
    { value: 'hiragana', label: '히라가나' },
    { value: 'katakana', label: '카타카나' },
    { value: 'mixed', label: '혼합' },
  ];

  const voiceGenders: { value: VoiceGender; label: string }[] = [
    { value: 'female', label: '여성' },
    { value: 'male', label: '남성' },
    { value: 'mixed', label: '남녀 랜덤' },
  ];

  const countOptions: { value: QuestionCountOption; label: string }[] = [
    { value: 10, label: '10문제' },
    { value: 20, label: '20문제' },
    { value: 'all', label: '전체' },
  ];

  const speedOptions: { value: SpeechSpeed; label: string }[] = [
    { value: 'normal', label: '보통' },
    { value: 'slow', label: '천천히' },
  ];

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">퀴즈 설정</h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
          <span>
            지금 복습{' '}
            <strong className="font-semibold text-indigo-700">
              {srsSummary.dueNow}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>새 문자 {srsSummary.newCount}</span>
          <span aria-hidden="true">·</span>
          <span>장기 기억 {srsSummary.longTermCount}</span>
        </div>
        {srsSummary.dueNow === 0 && srsSummary.nextUpcomingAt && (
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            다음 권장 복습: {formatRelativeDue(srsSummary.nextUpcomingAt)} (지금
            풀면 취약 문자부터 미리 복습)
          </p>
        )}
      </div>

      {/* 1. Quiz Mode (3 modes including Finger Handwriting) */}
      <div className="pt-4 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-600 mb-2">
          학습 모드
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
          {quizModes.map((m) => {
            const active = settings.quizMode === m.value;
            return (
              <button
                key={m.value}
                type="button"
                onClick={() => onUpdateSettings({ quizMode: m.value })}
                className={`py-2 px-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Order Strategy */}
      <div className="pt-4 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-600 mb-2">
          출제 방식
        </span>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          {orderModes.map((o) => {
            const active = settings.orderMode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => onUpdateSettings({ orderMode: o.value })}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {settings.orderMode === 'srs'
            ? '틀린 문자는 1분·10분·30분·2시간·8시간·1일 주기로 우선 출제하고, 아는 문자는 간격을 넓힙니다.'
            : '선택한 범위의 문자를 동일한 확률로 무작위 출제합니다.'}
        </p>
      </div>

      {/* 3. Native Voice Speaker & Speed */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div>
          <span className="block text-xs font-medium text-slate-600 mb-2">
            원어민 녹음 음성
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            {voiceGenders.map((v) => {
              const active = settings.voiceGender === v.value;
              return (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => onUpdateSettings({ voiceGender: v.value })}
                  className={`py-2 px-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {speedOptions.map((sp) => {
              const active = settings.speechSpeed === sp.value;
              return (
                <button
                  key={sp.value}
                  type="button"
                  onClick={() => onUpdateSettings({ speechSpeed: sp.value })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  속도 {sp.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ soundEffects: !settings.soundEffects })
            }
            aria-pressed={settings.soundEffects}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              settings.soundEffects
                ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'border-slate-200 text-slate-400 hover:bg-slate-50'
            }`}
          >
            {settings.soundEffects ? (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>효과음 {settings.soundEffects ? '켜짐' : '꺼짐'}</span>
          </button>
        </div>
      </div>

      {/* 4. Input Language (only shown prominently when see-type is active, or compactly accessible) */}
      {settings.quizMode === 'see-type' && (
        <div className="pt-4 border-t border-slate-100">
          <span className="block text-xs font-medium text-slate-600 mb-2">
            발음 입력 언어
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            {inputLanguages.map((lang) => {
              const active = settings.inputLanguage === lang.value;
              return (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() => onUpdateSettings({ inputLanguage: lang.value })}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Script Mode */}
      <div className="pt-4 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-600 mb-2">
          문자 종류
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
          {scriptModes.map((s) => {
            const active = settings.scriptMode === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => onUpdateSettings({ scriptMode: s.value })}
                className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Row Scope Selector */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            출제 범위 · {selectedCharCount}자
          </span>
          <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-700">
            <button
              type="button"
              onClick={() => applyRowPreset('all')}
              className="hover:underline"
            >
              전체
            </button>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <button
              type="button"
              onClick={() => applyRowPreset('first5')}
              className="hover:underline"
            >
              앞 5행
            </button>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <button
              type="button"
              onClick={() => applyRowPreset('last5')}
              className="hover:underline"
            >
              뒤 5행
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {KANA_ROWS.map((row) => {
            const isSelected = settings.selectedRows.includes(row.id);
            const headChar =
              settings.scriptMode === 'katakana'
                ? row.katakanaHead
                : row.hiraganaHead;
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => toggleRow(row.id)}
                aria-pressed={isSelected}
                className={`py-2 px-1 rounded-lg border text-center transition-colors ${
                  isSelected
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-semibold'
                    : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600'
                }`}
              >
                <span className="block font-kana text-base leading-tight">
                  {headChar}
                </span>
                <span className="block font-mono text-[10px] mt-0.5">
                  {row.romajiHead}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 7. Question Count */}
      <div className="pt-4 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-600 mb-2">
          1회 문제 수
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
          {countOptions.map((opt) => {
            const active = settings.questionCount === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => onUpdateSettings({ questionCount: opt.value })}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap tabular-nums ${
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

      {/* 8. Kana Font Option */}
      <div className="pt-4 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-600 mb-2">
          문자 폰트
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {KANA_FONTS.map((font) => {
            const active = settings.kanaFont === font.id;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => onUpdateSettings({ kanaFont: font.id })}
                aria-pressed={active}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-semibold'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span
                  className="text-lg leading-none shrink-0"
                  style={{ fontFamily: font.fontFamily }}
                  lang="ja"
                >
                  あ
                </span>
                <span className="text-xs truncate">{font.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
