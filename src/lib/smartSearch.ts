import type { Lang, RentalCategory, TicketItem, VendorRentalItem } from '../types';

// Russian ЙЦУКЕН -> English QWERTY map
const RU_TO_EN: Record<string, string> = {
  й: 'q', ц: 'w', у: 'e', к: 'r', е: 't', н: 'y', г: 'u', ш: 'i', щ: 'o', з: 'p',
  х: '[', ъ: ']', ф: 'a', ы: 's', в: 'd', а: 'f', п: 'g', р: 'h', о: 'j', л: 'k',
  д: 'l', ж: ';', э: "'", я: 'z', ч: 'x', с: 'c', м: 'v', и: 'b', т: 'n', ь: 'm',
  б: ',', ю: '.', ё: '`',
};

const EN_TO_RU: Record<string, string> = Object.fromEntries(
  Object.entries(RU_TO_EN).map(([ru, en]) => [en, ru])
);

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

const CATEGORY_SYNONYMS: Record<RentalCategory, string[]> = {
  ski: [
    'ski', 'changi', 'chang', 'lyji', 'lyj', 'lyja', 'lij', 'lija',
    'karving', 'carving', 'slalom', 'gornye', 'changisi',
  ],
  snowboard: [
    'snowboard', 'snoubord', 'snoub', 'snow', 'snou', 'doska', 'bord',
    'all-mountain', 'freeride',
  ],
  clothing: [
    'kiyim', 'kurtka', 'jacket', 'shlem', 'helmet', 'kaska', 'termo',
    'termokurtka', 'komplekt', 'odejda', 'ekipirovka', 'kombinezon',
    'ochki', 'maska', 'goggles', 'gloves', 'qolqop',
  ],
  instructor: [
    'instruktor', 'instructor', 'trener', 'ustoz', 'coach', 'teacher',
    'obuchenie', 'dars', 'orgatish',
  ],
  other: ['boshqa', 'other', 'aksessuar', 'chana', 'sani', 'sled'],
};

export function normalizeBase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’'`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function transliterateCyrToLat(text: string): string {
  let out = '';
  for (const ch of text.toLowerCase()) {
    out += CYR_TO_LAT[ch] ?? ch;
  }
  return normalizeBase(out);
}

export function fixKeyboardLayout(text: string): {
  asEn: string;
  asRuLat: string;
} {
  let asEn = '';
  let asRu = '';
  for (const ch of text.toLowerCase()) {
    asEn += RU_TO_EN[ch] ?? ch;
    asRu += EN_TO_RU[ch] ?? ch;
  }
  return {
    asEn: normalizeBase(asEn),
    asRuLat: transliterateCyrToLat(asRu),
  };
}

function stripUzbekSuffix(token: string): string {
  return token.replace(/(larim|lari|lar|ning|dan|dagi|ga|ni|da|si|i)$/i, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[b.length];
}

function buildSearchTokens(item: VendorRentalItem): string[] {
  const rawText = [
    item.title.uz,
    item.title.en,
    item.title.ru,
    item.vendorName ?? '',
    item.category,
    ...(CATEGORY_SYNONYMS[item.category] ?? []),
  ].join(' ');

  const normalized = transliterateCyrToLat(rawText);
  const words = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  const stems = words.map(stripUzbekSuffix).filter((w) => w.length >= 2);
  return Array.from(new Set([...words, ...stems]));
}

function scoreCandidateAgainstTokens(
  cand: string,
  titleLat: string,
  tokens: string[]
): { score: number; exactPhrase: boolean } {
  const cleanCand = cand.replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanTitle = titleLat.replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();

  // Exact full-title or multi-word phrase match gets top priority
  if (cleanCand.length >= 3 && cleanTitle.includes(cleanCand)) {
    return {
      score: cleanTitle === cleanCand ? 1000 : 500,
      exactPhrase: true,
    };
  }

  const candWords = cleanCand
    .split(/\s+/)
    .filter((w) => w.length >= 2 || /^\d+$/.test(w));

  if (candWords.length === 0) {
    return { score: 0, exactPhrase: false };
  }

  let matchedWords = 0;
  let totalScore = 0;

  for (const cw of candWords) {
    const stem = stripUzbekSuffix(cw);
    const variants = stem.length >= 2 && stem !== cw ? [cw, stem] : [cw];

    let wordMax = 0;
    for (const v of variants) {
      for (const tok of tokens) {
        if (tok === v) {
          wordMax = Math.max(wordMax, 100);
        } else if (v.length >= 2 && tok.startsWith(v)) {
          wordMax = Math.max(wordMax, 80);
        } else if (v.length >= 3 && tok.length >= 3) {
          const dist = levenshtein(v, tok);
          const maxDist = v.length >= 6 ? 2 : 1;
          if (dist <= maxDist) {
            wordMax = Math.max(wordMax, 65 - dist * 15);
          }
        }
      }
    }

    if (wordMax > 0) {
      matchedWords++;
      totalScore += wordMax;
    }
  }

  // Strict multi-word match: ALL query words must match (for 1-2 words) or >=80% for 3+ words
  const required =
    candWords.length <= 2 ? candWords.length : Math.ceil(candWords.length * 0.8);
  if (matchedWords < required) {
    return { score: 0, exactPhrase: false };
  }

  return { score: totalScore, exactPhrase: false };
}

export interface SmartSearchResult {
  items: VendorRentalItem[];
  correctedQuery: string | null;
}

export function runSmartSearch(
  allItems: VendorRentalItem[],
  query: string,
  category: 'all' | RentalCategory,
  lang: Lang
): SmartSearchResult {
  const active = allItems.filter(
    (it) => it.isActive && (category === 'all' || it.category === category)
  );

  const trimmed = query.trim();
  if (!trimmed) {
    return { items: active, correctedQuery: null };
  }

  const normOrig = transliterateCyrToLat(trimmed);
  const layout = fixKeyboardLayout(trimmed);
  const candidates = Array.from(
    new Set(
      [
        normOrig,
        stripUzbekSuffix(normOrig),
        layout.asEn,
        stripUzbekSuffix(layout.asEn),
        layout.asRuLat,
      ].filter((c) => c.length >= 1)
    )
  );

  const scored: {
    item: VendorRentalItem;
    score: number;
    exactPhrase: boolean;
  }[] = [];

  for (const item of active) {
    const tokens = buildSearchTokens(item);
    const titleLat = transliterateCyrToLat(
      `${item.title[lang]} ${item.title.uz} ${item.title.en} ${item.title.ru}`
    );

    let bestScore = 0;
    let bestExact = false;

    for (const cand of candidates) {
      const res = scoreCandidateAgainstTokens(cand, titleLat, tokens);
      if (res.score > bestScore) {
        bestScore = res.score;
        bestExact = res.exactPhrase;
      }
    }

    if (bestScore > 0) {
      scored.push({ item, score: bestScore, exactPhrase: bestExact });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  // If exact phrase match(es) exist (e.g. user clicked or typed exact item name), show ONLY exact phrase matches!
  const exactMatches = scored.filter((s) => s.exactPhrase);
  const finalResults = exactMatches.length > 0 ? exactMatches : scored;

  const hasCyrillic = /[а-яё]/i.test(trimmed);
  const correctedQuery =
    hasCyrillic && layout.asEn !== normOrig && finalResults.length > 0
      ? layout.asEn
      : null;

  return {
    items: finalResults.map((s) => s.item),
    correctedQuery,
  };
}

export function runSmartTicketSearch(
  allTickets: TicketItem[],
  query: string,
  lang: Lang
): { items: TicketItem[]; correctedQuery: string | null } {
  const active = allTickets.filter((t) => t.isActive);
  const trimmed = query.trim();
  if (!trimmed) {
    return { items: active, correctedQuery: null };
  }

  const normOrig = transliterateCyrToLat(trimmed);
  const layout = fixKeyboardLayout(trimmed);
  const candidates = Array.from(
    new Set(
      [
        normOrig,
        stripUzbekSuffix(normOrig),
        layout.asEn,
        stripUzbekSuffix(layout.asEn),
        layout.asRuLat,
      ].filter((c) => c.length >= 1)
    )
  );

  const scored: { item: TicketItem; score: number; exactPhrase: boolean }[] = [];

  for (const ticket of active) {
    const rawText = [
      ticket.name[lang],
      ticket.name.uz,
      ticket.name.en,
      ticket.name.ru,
      ticket.desc[lang],
      ticket.desc.uz,
      ticket.slug,
    ].join(' ');
    const fullLat = transliterateCyrToLat(rawText);
    const words = fullLat.split(/[^a-z0-9]+/).filter(Boolean);
    const tokens = Array.from(
      new Set([
        ...words,
        ...words.map(stripUzbekSuffix).filter((w) => w.length >= 2),
      ])
    );

    let bestScore = 0;
    let bestExact = false;
    for (const cand of candidates) {
      const res = scoreCandidateAgainstTokens(cand, fullLat, tokens);
      if (res.score > bestScore) {
        bestScore = res.score;
        bestExact = res.exactPhrase;
      }
    }

    if (bestScore > 0) {
      scored.push({ item: ticket, score: bestScore, exactPhrase: bestExact });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const exactMatches = scored.filter((s) => s.exactPhrase);
  const finalResults = exactMatches.length > 0 ? exactMatches : scored;

  const hasCyrillic = /[а-яё]/i.test(trimmed);
  const correctedQuery =
    hasCyrillic && layout.asEn !== normOrig && finalResults.length > 0
      ? layout.asEn
      : null;

  return {
    items: finalResults.map((s) => s.item),
    correctedQuery,
  };
}
