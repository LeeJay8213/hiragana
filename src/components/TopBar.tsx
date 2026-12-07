import { RotateCcw } from 'lucide-react';
import type { AppView } from '../types';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  dueCount: number;
  onStartFreshQuiz: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  dueCount,
  onStartFreshQuiz,
}: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'quiz', label: '퀴즈' },
    { id: 'chart', label: '오십음표' },
    {
      id: 'memory',
      label: dueCount > 0 ? `기억 현황 (${dueCount})` : '기억 현황',
    },
  ];

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeView('quiz')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-indigo-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 rounded"
        >
          오십음 퀴즈
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="주요 메뉴"
          className="flex items-center gap-4 sm:gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 rounded tabular-nums ${
                  isActive
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-indigo-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartFreshQuiz}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>새 퀴즈</span>
          </button>
        </div>
      </div>
    </header>
  );
}
