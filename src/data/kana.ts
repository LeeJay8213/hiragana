import type { KanaChar, KanaRowId, KanaRowMeta } from '../types';

export const KANA_ROWS: KanaRowMeta[] = [
  { id: 'a', label: 'あ행', hiraganaHead: 'あ', katakanaHead: 'ア', romajiHead: 'a' },
  { id: 'ka', label: 'か행', hiraganaHead: 'か', katakanaHead: 'カ', romajiHead: 'k' },
  { id: 'sa', label: 'さ행', hiraganaHead: 'さ', katakanaHead: 'サ', romajiHead: 's' },
  { id: 'ta', label: 'た행', hiraganaHead: 'た', katakanaHead: 'タ', romajiHead: 't' },
  { id: 'na', label: 'な행', hiraganaHead: 'な', katakanaHead: 'ナ', romajiHead: 'n' },
  { id: 'ha', label: 'は행', hiraganaHead: 'は', katakanaHead: 'ハ', romajiHead: 'h' },
  { id: 'ma', label: 'ま행', hiraganaHead: 'ま', katakanaHead: 'マ', romajiHead: 'm' },
  { id: 'ya', label: 'や행', hiraganaHead: 'や', katakanaHead: 'ヤ', romajiHead: 'y' },
  { id: 'ra', label: 'ら행', hiraganaHead: 'ら', katakanaHead: 'ラ', romajiHead: 'r' },
  { id: 'wa', label: 'わ·ん', hiraganaHead: 'わ', katakanaHead: 'ワ', romajiHead: 'w/n' },
];

export const ALL_ROW_IDS: KanaRowId[] = KANA_ROWS.map((r) => r.id);

export const KANA_LIST: KanaChar[] = [
  // あ행
  { id: 'a', row: 'a', col: 0, hiragana: 'あ', katakana: 'ア', romaji: 'a', romajiAccepted: ['a'], hangul: '아', hangulAccepted: ['아'], ttsText: 'あ', soundGroup: 'a' },
  { id: 'i', row: 'a', col: 1, hiragana: 'い', katakana: 'イ', romaji: 'i', romajiAccepted: ['i'], hangul: '이', hangulAccepted: ['이'], ttsText: 'い', soundGroup: 'i' },
  { id: 'u', row: 'a', col: 2, hiragana: 'う', katakana: 'ウ', romaji: 'u', romajiAccepted: ['u'], hangul: '우', hangulAccepted: ['우'], ttsText: 'う', soundGroup: 'u' },
  { id: 'e', row: 'a', col: 3, hiragana: 'え', katakana: 'エ', romaji: 'e', romajiAccepted: ['e'], hangul: '에', hangulAccepted: ['에'], ttsText: 'え', soundGroup: 'e' },
  { id: 'o', row: 'a', col: 4, hiragana: 'お', katakana: 'オ', romaji: 'o', romajiAccepted: ['o'], hangul: '오', hangulAccepted: ['오'], ttsText: 'お', soundGroup: 'o' },

  // か행
  { id: 'ka', row: 'ka', col: 0, hiragana: 'か', katakana: 'カ', romaji: 'ka', romajiAccepted: ['ka'], hangul: '카', hangulAccepted: ['카'], ttsText: 'か', soundGroup: 'ka' },
  { id: 'ki', row: 'ka', col: 1, hiragana: 'き', katakana: 'キ', romaji: 'ki', romajiAccepted: ['ki'], hangul: '키', hangulAccepted: ['키'], ttsText: 'き', soundGroup: 'ki' },
  { id: 'ku', row: 'ka', col: 2, hiragana: 'く', katakana: 'ク', romaji: 'ku', romajiAccepted: ['ku'], hangul: '쿠', hangulAccepted: ['쿠'], ttsText: 'く', soundGroup: 'ku' },
  { id: 'ke', row: 'ka', col: 3, hiragana: 'け', katakana: 'ケ', romaji: 'ke', romajiAccepted: ['ke'], hangul: '케', hangulAccepted: ['케'], ttsText: 'け', soundGroup: 'ke' },
  { id: 'ko', row: 'ka', col: 4, hiragana: 'こ', katakana: 'コ', romaji: 'ko', romajiAccepted: ['ko'], hangul: '코', hangulAccepted: ['코'], ttsText: 'こ', soundGroup: 'ko' },

  // さ행
  { id: 'sa', row: 'sa', col: 0, hiragana: 'さ', katakana: 'サ', romaji: 'sa', romajiAccepted: ['sa'], hangul: '사', hangulAccepted: ['사'], ttsText: 'さ', soundGroup: 'sa' },
  { id: 'shi', row: 'sa', col: 1, hiragana: 'し', katakana: 'シ', romaji: 'shi', romajiAccepted: ['shi', 'si'], hangul: '시', hangulAccepted: ['시'], ttsText: 'し', soundGroup: 'shi', note: '로마자 shi / si 모두 입력 가능' },
  { id: 'su', row: 'sa', col: 2, hiragana: 'す', katakana: 'ス', romaji: 'su', romajiAccepted: ['su'], hangul: '스', hangulAccepted: ['스', '수'], ttsText: 'す', soundGroup: 'su' },
  { id: 'se', row: 'sa', col: 3, hiragana: 'せ', katakana: 'セ', romaji: 'se', romajiAccepted: ['se'], hangul: '세', hangulAccepted: ['세'], ttsText: 'せ', soundGroup: 'se' },
  { id: 'so', row: 'sa', col: 4, hiragana: 'そ', katakana: 'ソ', romaji: 'so', romajiAccepted: ['so'], hangul: '소', hangulAccepted: ['소'], ttsText: 'そ', soundGroup: 'so' },

  // た행
  { id: 'ta', row: 'ta', col: 0, hiragana: 'た', katakana: 'タ', romaji: 'ta', romajiAccepted: ['ta'], hangul: '타', hangulAccepted: ['타'], ttsText: 'た', soundGroup: 'ta' },
  { id: 'chi', row: 'ta', col: 1, hiragana: 'ち', katakana: 'チ', romaji: 'chi', romajiAccepted: ['chi', 'ti'], hangul: '치', hangulAccepted: ['치'], ttsText: 'ち', soundGroup: 'chi', note: '로마자 chi / ti 모두 입력 가능' },
  { id: 'tsu', row: 'ta', col: 2, hiragana: 'つ', katakana: 'ツ', romaji: 'tsu', romajiAccepted: ['tsu', 'tu'], hangul: '츠', hangulAccepted: ['츠', '쓰', '쯔'], ttsText: 'つ', soundGroup: 'tsu', note: '로마자 tsu / tu, 한글 츠·쓰 가능' },
  { id: 'te', row: 'ta', col: 3, hiragana: 'て', katakana: 'テ', romaji: 'te', romajiAccepted: ['te'], hangul: '테', hangulAccepted: ['테'], ttsText: 'て', soundGroup: 'te' },
  { id: 'to', row: 'ta', col: 4, hiragana: 'と', katakana: 'ト', romaji: 'to', romajiAccepted: ['to'], hangul: '토', hangulAccepted: ['토'], ttsText: 'と', soundGroup: 'to' },

  // な행
  { id: 'na', row: 'na', col: 0, hiragana: 'な', katakana: 'ナ', romaji: 'na', romajiAccepted: ['na'], hangul: '나', hangulAccepted: ['나'], ttsText: 'な', soundGroup: 'na' },
  { id: 'ni', row: 'na', col: 1, hiragana: 'に', katakana: 'ニ', romaji: 'ni', romajiAccepted: ['ni'], hangul: '니', hangulAccepted: ['니'], ttsText: 'に', soundGroup: 'ni' },
  { id: 'nu', row: 'na', col: 2, hiragana: 'ぬ', katakana: 'ヌ', romaji: 'nu', romajiAccepted: ['nu'], hangul: '누', hangulAccepted: ['누'], ttsText: 'ぬ', soundGroup: 'nu' },
  { id: 'ne', row: 'na', col: 3, hiragana: 'ね', katakana: 'ネ', romaji: 'ne', romajiAccepted: ['ne'], hangul: '네', hangulAccepted: ['네'], ttsText: 'ね', soundGroup: 'ne' },
  { id: 'no', row: 'na', col: 4, hiragana: 'の', katakana: 'ノ', romaji: 'no', romajiAccepted: ['no'], hangul: '노', hangulAccepted: ['노'], ttsText: 'の', soundGroup: 'no' },

  // は행
  { id: 'ha', row: 'ha', col: 0, hiragana: 'は', katakana: 'ハ', romaji: 'ha', romajiAccepted: ['ha'], hangul: '하', hangulAccepted: ['하'], ttsText: 'ハ', soundGroup: 'ha' },
  { id: 'hi', row: 'ha', col: 1, hiragana: 'ひ', katakana: 'ヒ', romaji: 'hi', romajiAccepted: ['hi'], hangul: '히', hangulAccepted: ['히'], ttsText: 'ひ', soundGroup: 'hi' },
  { id: 'fu', row: 'ha', col: 2, hiragana: 'ふ', katakana: 'フ', romaji: 'fu', romajiAccepted: ['fu', 'hu'], hangul: '후', hangulAccepted: ['후', '푸'], ttsText: 'ふ', soundGroup: 'fu', note: '로마자 fu / hu, 한글 후·푸 가능' },
  { id: 'he', row: 'ha', col: 3, hiragana: 'へ', katakana: 'ヘ', romaji: 'he', romajiAccepted: ['he'], hangul: '헤', hangulAccepted: ['헤'], ttsText: 'ヘ', soundGroup: 'he' },
  { id: 'ho', row: 'ha', col: 4, hiragana: 'ほ', katakana: 'ホ', romaji: 'ho', romajiAccepted: ['ho'], hangul: '호', hangulAccepted: ['호'], ttsText: 'ほ', soundGroup: 'ho' },

  // ま행
  { id: 'ma', row: 'ma', col: 0, hiragana: 'ま', katakana: 'マ', romaji: 'ma', romajiAccepted: ['ma'], hangul: '마', hangulAccepted: ['마'], ttsText: 'ま', soundGroup: 'ma' },
  { id: 'mi', row: 'ma', col: 1, hiragana: 'み', katakana: 'ミ', romaji: 'mi', romajiAccepted: ['mi'], hangul: '미', hangulAccepted: ['미'], ttsText: 'み', soundGroup: 'mi' },
  { id: 'mu', row: 'ma', col: 2, hiragana: 'む', katakana: 'ム', romaji: 'mu', romajiAccepted: ['mu'], hangul: '무', hangulAccepted: ['무'], ttsText: 'む', soundGroup: 'mu' },
  { id: 'me', row: 'ma', col: 3, hiragana: 'め', katakana: 'メ', romaji: 'me', romajiAccepted: ['me'], hangul: '메', hangulAccepted: ['메'], ttsText: 'め', soundGroup: 'me' },
  { id: 'mo', row: 'ma', col: 4, hiragana: 'も', katakana: 'モ', romaji: 'mo', romajiAccepted: ['mo'], hangul: '모', hangulAccepted: ['모'], ttsText: 'も', soundGroup: 'mo' },

  // や행
  { id: 'ya', row: 'ya', col: 0, hiragana: 'や', katakana: 'ヤ', romaji: 'ya', romajiAccepted: ['ya'], hangul: '야', hangulAccepted: ['야'], ttsText: 'や', soundGroup: 'ya' },
  { id: 'yu', row: 'ya', col: 2, hiragana: 'ゆ', katakana: 'ユ', romaji: 'yu', romajiAccepted: ['yu'], hangul: '유', hangulAccepted: ['유'], ttsText: 'ゆ', soundGroup: 'yu' },
  { id: 'yo', row: 'ya', col: 4, hiragana: 'よ', katakana: 'ヨ', romaji: 'yo', romajiAccepted: ['yo'], hangul: '요', hangulAccepted: ['요'], ttsText: 'よ', soundGroup: 'yo' },

  // ら행
  { id: 'ra', row: 'ra', col: 0, hiragana: 'ら', katakana: 'ラ', romaji: 'ra', romajiAccepted: ['ra', 'la'], hangul: '라', hangulAccepted: ['라'], ttsText: 'ら', soundGroup: 'ra' },
  { id: 'ri', row: 'ra', col: 1, hiragana: 'り', katakana: 'リ', romaji: 'ri', romajiAccepted: ['ri', 'li'], hangul: '리', hangulAccepted: ['리'], ttsText: 'り', soundGroup: 'ri' },
  { id: 'ru', row: 'ra', col: 2, hiragana: 'る', katakana: 'ル', romaji: 'ru', romajiAccepted: ['ru', 'lu'], hangul: '루', hangulAccepted: ['루'], ttsText: 'る', soundGroup: 'ru' },
  { id: 're', row: 'ra', col: 3, hiragana: 'れ', katakana: 'レ', romaji: 're', romajiAccepted: ['re', 'le'], hangul: '레', hangulAccepted: ['레'], ttsText: 'れ', soundGroup: 're' },
  { id: 'ro', row: 'ra', col: 4, hiragana: 'ろ', katakana: 'ロ', romaji: 'ro', romajiAccepted: ['ro', 'lo'], hangul: '로', hangulAccepted: ['로'], ttsText: 'ろ', soundGroup: 'ro' },

  // わ행 + ん
  { id: 'wa', row: 'wa', col: 0, hiragana: 'わ', katakana: 'ワ', romaji: 'wa', romajiAccepted: ['wa'], hangul: '와', hangulAccepted: ['와'], ttsText: 'わ', soundGroup: 'wa' },
  { id: 'wo', row: 'wa', col: 2, hiragana: 'を', katakana: 'ヲ', romaji: 'wo', romajiAccepted: ['wo', 'o'], hangul: '오', hangulAccepted: ['오', '워'], ttsText: 'を', soundGroup: 'o', note: '현대 일본어 발음은 오(o), 입력은 wo / o' },
  { id: 'n', row: 'wa', col: 4, hiragana: 'ん', katakana: 'ン', romaji: 'n', romajiAccepted: ['n', 'nn'], hangul: '응', hangulAccepted: ['응', 'ㄴ', '은'], ttsText: 'ん', soundGroup: 'n', note: '로마자 n / nn, 한글 응·ㄴ 가능' },
];

export const KANA_BY_ID: Record<string, KanaChar> = Object.fromEntries(
  KANA_LIST.map((item) => [item.id, item])
);
