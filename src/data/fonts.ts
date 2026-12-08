import type { KanaFontId } from '../types';

export interface KanaFontOption {
  id: KanaFontId;
  name: string;
  shortLabel: string;
  fontFamily: string;
}

export const KANA_FONTS: KanaFontOption[] = [
  {
    id: 'yuji-syuku',
    name: 'Yuji Syuku',
    shortLabel: '붓펜 손글씨',
    fontFamily: '"Yuji Syuku", "Shippori Mincho", serif',
  },
  {
    id: 'klee',
    name: 'Klee One',
    shortLabel: '교과서체',
    fontFamily: '"Klee One", "Hiragino Kaku Gothic ProN", sans-serif',
  },
  {
    id: 'shippori',
    name: 'Shippori Mincho',
    shortLabel: '명조체',
    fontFamily: '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif',
  },
  {
    id: 'noto-sans',
    name: 'Noto Sans JP',
    shortLabel: '표준 고딕',
    fontFamily: '"Noto Sans JP", "Hiragino Sans", sans-serif',
  },
  {
    id: 'zen-maru',
    name: 'Zen Maru Gothic',
    shortLabel: '둥근 고딕',
    fontFamily: '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif',
  },
  {
    id: 'kiwi-maru',
    name: 'Kiwi Maru',
    shortLabel: '부드러운 필기',
    fontFamily: '"Kiwi Maru", "Hiragino Mincho ProN", serif',
  },
];

export function getKanaFontStack(id: KanaFontId): string {
  return (
    KANA_FONTS.find((f) => f.id === id)?.fontFamily ??
    KANA_FONTS[0].fontFamily
  );
}
