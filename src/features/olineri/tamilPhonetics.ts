import {
  CharacterHighlightSegment,
  PhonemeResult,
  PhonemeStatus,
  TamilPhonemeGuideItem,
} from './types';
import phonemeInventory from '../../../modules/olineri-core/language-resources/ta/phoneme_inventory.json';
import stringsTa from '../../../modules/olineri-core/language-resources/ta/feedback/strings_ta.json';
import stringsEn from '../../../modules/olineri-core/language-resources/ta/feedback/strings_en.json';

/**
 * Tamil articulatory coaching tips for key phonetic distinctions
 * aligned with Olineri Core's Tamil phonological model.
 */
const ARTICULATORY_TIPS: Record<string, { ta: string; en: string; focus?: boolean }> = {
  '/ɻ/': {
    ta: 'ழகரம்: நாவின் நுனியை மேல்நோக்கி வளைத்து, மேல் அண்ணத்தைத் தொடாமல் காற்று மென்மையாக வெளிப்படுமாறு ஒலிக்கவும்.',
    en: 'Retroflex ழ (/ɻ/): Curl tongue tip backward toward the hard palate without touching it.',
    focus: true,
  },
  '/ɭ/': {
    ta: 'ளகரம்: நாவின் நுனியை மேல்நோக்கி வளைத்து மேல் அண்ணத்தைத் தொட்டு ஒலிக்கவும்.',
    en: 'Retroflex ள (/ɭ/): Curl tongue tip back to touch the hard palate firmly.',
    focus: true,
  },
  '/l/': {
    ta: 'லகரம்: நாவின் நுனி மேல்வாய்ப் பற்களின் அடிப்பகுதியைத் தொட்டு மென்மையாக ஒலிக்கவும்.',
    en: 'Alveolar ல (/l/): Touch the tip of the tongue gently against the upper alveolar ridge.',
    focus: true,
  },
  '/r/': {
    ta: 'வல்லின றகரம்: நாவின் நுனியை மேல்வாய்ப் பல்லடியில் அழுத்தி அதிர்வுடன் (trill) ஒலிக்கவும்.',
    en: 'Alveolar trill ற (/r/): Vibrate the tongue tip firmly against the alveolar ridge.',
    focus: true,
  },
  '/ɾ/': {
    ta: 'இடையின ரகரம்: நாவின் நுனியை மேல்வாய்ப் பல்லடியில் ஒருமுறை மென்மையாகத் தட்டி ஒலிக்கவும்.',
    en: 'Alveolar tap ர (/ɾ/): Lightly tap the tongue tip once against the alveolar ridge.',
    focus: true,
  },
  '/ʈ/': {
    ta: 'டகரம்: நாவின் நுனியை மேல்நோக்கி வளைத்து மேல் அண்ணத்தில் மோதி ஒலிக்கவும்.',
    en: 'Retroflex ட (/ʈ/): Curl tongue back against the hard palate.',
    focus: true,
  },
  '/ɳ/': {
    ta: 'டண்ணகரம் (ண): நாவை மேல்நோக்கி வளைத்து அண்ணத்தைத் தொட்டு மூக்கொலியாக ஒலிக்கவும்.',
    en: 'Retroflex nasal ண (/ɳ/): Curl tongue back to the hard palate with nasal resonance.',
    focus: true,
  },
  '/t̪/': {
    ta: 'தகரம்: நாவின் நுனியை மேல்வாய்ப் பற்களின் பின்புறம் தொட்டு ஒலிக்கவும்.',
    en: 'Dental த (/t̪/): Place tongue tip directly behind the upper front teeth.',
  },
  '/n̪/': {
    ta: 'தந்நகரம் (ந): நாவின் நுனி மேல்வாய்ப் பற்களின் பின்புறம் தொட்டு மூக்கொலியாக ஒலிக்கவும்.',
    en: 'Dental nasal ந (/n̪/): Touch tongue tip behind upper teeth with nasal airflow.',
  },
  '/n/': {
    ta: 'றன்னகரம் (ன): நாவின் நுனி மேல்வாய்ப் பல்லடியைத் தொட்டு மூக்கொலியாக ஒலிக்கவும்.',
    en: 'Alveolar nasal ன (/n/): Place tongue tip on the alveolar ridge with nasal airflow.',
  },
  '/aː/': {
    ta: 'நெடில் ஆ: வாயை நன்றாகத் திறந்து இரு மாத்திரை அளவு நீட்டி ஒலிக்கவும்.',
    en: 'Long vowel ஆ (/aː/): Hold for two beats (2 mathirai) with an open mouth.',
  },
  '/iː/': {
    ta: 'நெடில் ஈ: இதழ்களை விரித்து இரு மாத்திரை அளவு நீட்டி ஒலிக்கவும்.',
    en: 'Long vowel ஈ (/iː/): Hold for two beats with spread lips.',
  },
  '/uː/': {
    ta: 'நெடில் ஊ: இதழ்களைக் குவித்து இரு மாத்திரை அளவு நீட்டி ஒலிக்கவும்.',
    en: 'Long vowel ஊ (/uː/): Hold for two beats with rounded lips.',
  },
  '/eː/': {
    ta: 'நெடில் ஏ: இரு மாத்திரை அளவு தெளிவாக நீட்டி ஒலிக்கவும்.',
    en: 'Long vowel ஏ (/eː/): Sustain clearly for two beats.',
  },
  '/oː/': {
    ta: 'நெடில் ஓ: இதழ்களைக் குவித்து இரு மாத்திரை அளவு நீட்டி ஒலிக்கவும்.',
    en: 'Long vowel ஓ (/oː/): Sustain for two beats with rounded lips.',
  },
  '/x/': {
    ta: 'ஆய்த எழுத்து (ஃ): தொண்டையின் அடிப்பகுதியிலிருந்து மென்மையான காற்றொலியுடன் ஒலிக்கவும்.',
    en: 'Aytham ஃ (/x/): Soft velar/glottal fricative from the back of the throat.',
    focus: true,
  },
};

const INDEPENDENT_VOWELS: Record<number, string> = {
  0x0b85: '/ɐ/',
  0x0b86: '/aː/',
  0x0b87: '/i/',
  0x0b88: '/iː/',
  0x0b89: '/u/',
  0x0b8a: '/uː/',
  0x0b8e: '/e/',
  0x0b8f: '/eː/',
  0x0b90: '/aɪ/',
  0x0b92: '/o/',
  0x0b93: '/oː/',
  0x0b94: '/aʊ/',
};

const CONSONANTS: Record<number, string> = {
  0x0b95: '/k/',
  0x0b99: '/ŋ/',
  0x0b9a: '/t͡ʃ/',
  0x0b9e: '/ɲ/',
  0x0b9f: '/ʈ/',
  0x0ba3: '/ɳ/',
  0x0ba4: '/t̪/',
  0x0ba8: '/n̪/',
  0x0ba9: '/n/',
  0x0baa: '/p/',
  0x0bae: '/m/',
  0x0baf: '/j/',
  0x0bb0: '/ɾ/',
  0x0bb1: '/r/',
  0x0bb2: '/l/',
  0x0bb3: '/ɭ/',
  0x0bb4: '/ɻ/',
  0x0bb5: '/ʋ/',
  0x0bb8: '/s/',
  0x0ba7: '/ʂ/',
  0x0b9c: '/d͡ʒ/',
  0x0bb9: '/h/',
};

const VOWEL_MATRAS: Record<number, string> = {
  0x0bbe: '/aː/',
  0x0bbf: '/i/',
  0x0bc0: '/iː/',
  0x0bc1: '/u/',
  0x0bc2: '/uː/',
  0x0bc6: '/e/',
  0x0bc7: '/eː/',
  0x0bc8: '/aɪ/',
  0x0bca: '/o/',
  0x0bcb: '/oː/',
  0x0bcc: '/aʊ/',
};

const VIRAMA = 0x0bcd; // Pulli ்
const AYTHAM = 0x0b83; // Aytham ஃ

/**
 * Returns the UTF-8 byte length of a single Unicode code point.
 */
function utf8ByteLength(cp: number): number {
  if (cp <= 0x7f) return 1;
  if (cp <= 0x7ff) return 2;
  if (cp <= 0xffff) return 3;
  return 4;
}

/**
 * Builds a mapping from UTF-8 byte offsets to JS UTF-16 string indices.
 */
export function buildUtf8ToUtf16Map(text: string): Map<number, number> {
  const map = new Map<number, number>();
  let byteOffset = 0;
  let i = 0;
  while (i < text.length) {
    map.set(byteOffset, i);
    const cp = text.codePointAt(i) ?? 0;
    const utf16Len = cp > 0xffff ? 2 : 1;
    byteOffset += utf8ByteLength(cp);
    i += utf16Len;
  }
  map.set(byteOffset, text.length);
  return map;
}

/**
 * Slices a JS string using UTF-8 byte offsets returned by Olineri Core C++ engine.
 */
export function sliceByUtf8Offsets(text: string, startUtf8: number, endUtf8: number): string {
  const map = buildUtf8ToUtf16Map(text);
  const startIdx = map.get(startUtf8);
  const endIdx = map.get(endUtf8);
  if (startIdx !== undefined && endIdx !== undefined && endIdx >= startIdx) {
    return text.slice(startIdx, endIdx);
  }
  return '';
}

/**
 * Resolves localized Tamil & English feedback strings using Olineri Core's
 * language-resources/ta/feedback strings and articulatory guide.
 */
export function getFeedbackForPhoneme(phoneme: PhonemeResult): { ta: string; en: string } {
  const taMap = stringsTa.instructions as Record<string, string>;
  const enMap = stringsEn.instructions as Record<string, string>;

  if (phoneme.status === 'correct') {
    const tip = ARTICULATORY_TIPS[phoneme.expectedPhoneme];
    return {
      ta: tip ? `${taMap.correct} (${tip.ta})` : taMap.correct,
      en: tip ? `${enMap.correct} ${tip.en}` : enMap.correct,
    };
  }

  if (phoneme.status === 'substitution') {
    const subKey = phoneme.detectedPhoneme
      ? `${phoneme.expectedPhoneme}_sub_${phoneme.detectedPhoneme}`
      : '';
    if (subKey && taMap[subKey] && enMap[subKey]) {
      return { ta: taMap[subKey], en: enMap[subKey] };
    }
    const tip = ARTICULATORY_TIPS[phoneme.expectedPhoneme];
    if (tip) {
      return { ta: tip.ta, en: tip.en };
    }
    return { ta: taMap.substitution_default, en: enMap.substitution_default };
  }

  if (phoneme.status === 'omission') {
    return { ta: taMap.omission, en: enMap.omission };
  }

  return { ta: taMap.uncertain, en: enMap.uncertain };
}

/**
 * Converts a Tamil Aathichudi verse into an ordered list of grapheme-mapped phonetic
 * guide items (mirroring Olineri Core's `BrahmicG2P::convert_tamil` algorithm).
 */
export function analyzeTamilVersePhonetics(text: string): TamilPhonemeGuideItem[] {
  const items: TamilPhonemeGuideItem[] = [];
  const cps: { cp: number; utf16Start: number; utf16Len: number; byteStart: number; byteLen: number }[] = [];

  let byteOffset = 0;
  let idx = 0;
  while (idx < text.length) {
    const cp = text.codePointAt(idx) ?? 0;
    const utf16Len = cp > 0xffff ? 2 : 1;
    const byteLen = utf8ByteLength(cp);
    cps.push({ cp, utf16Start: idx, utf16Len, byteStart: byteOffset, byteLen });
    byteOffset += byteLen;
    idx += utf16Len;
  }

  let i = 0;
  while (i < cps.length) {
    const c = cps[i];

    // Skip whitespace & punctuation
    if (
      c.cp === 0x20 ||
      c.cp === 0x09 ||
      c.cp === 0x0a ||
      c.cp === 0x2e ||
      c.cp === 0x2c ||
      c.cp === 0x22
    ) {
      i++;
      continue;
    }

    if (INDEPENDENT_VOWELS[c.cp]) {
      const ipa = INDEPENDENT_VOWELS[c.cp];
      const grapheme = text.slice(c.utf16Start, c.utf16Start + c.utf16Len);
      const tip = ARTICULATORY_TIPS[ipa];
      items.push({
        grapheme,
        ipa,
        charStartUtf8: c.byteStart,
        charEndUtf8: c.byteStart + c.byteLen,
        category: 'vowel',
        tipTa: tip?.ta ?? `உயிர் எழுத்து "${grapheme}" (${ipa}) — தெளிவாக ஒலிக்கவும்.`,
        tipEn: tip?.en ?? `Vowel "${grapheme}" (${ipa}) — articulate clearly.`,
        isFocusSound: Boolean(tip?.focus),
      });
      i++;
      continue;
    }

    if (c.cp === AYTHAM) {
      const ipa = '/x/';
      const tip = ARTICULATORY_TIPS[ipa];
      items.push({
        grapheme: 'ஃ',
        ipa,
        charStartUtf8: c.byteStart,
        charEndUtf8: c.byteStart + c.byteLen,
        category: 'special',
        tipTa: tip.ta,
        tipEn: tip.en,
        isFocusSound: true,
      });
      i++;
      continue;
    }

    if (CONSONANTS[c.cp]) {
      const consIpa = CONSONANTS[c.cp];
      let endUtf16 = c.utf16Start + c.utf16Len;
      let endByte = c.byteStart + c.byteLen;
      let fullIpa = consIpa;

      const next = i + 1 < cps.length ? cps[i + 1] : null;
      if (next && next.cp === VIRAMA) {
        endUtf16 = next.utf16Start + next.utf16Len;
        endByte = next.byteStart + next.byteLen;
        i += 2;
      } else if (next && VOWEL_MATRAS[next.cp]) {
        endUtf16 = next.utf16Start + next.utf16Len;
        endByte = next.byteStart + next.byteLen;
        fullIpa = `${consIpa} + ${VOWEL_MATRAS[next.cp]}`;
        i += 2;
      } else {
        // Inherent vowel /ɐ/
        fullIpa = `${consIpa} + /ɐ/`;
        i += 1;
      }

      const grapheme = text.slice(c.utf16Start, endUtf16);
      const tip = ARTICULATORY_TIPS[consIpa];
      items.push({
        grapheme,
        ipa: fullIpa,
        charStartUtf8: c.byteStart,
        charEndUtf8: endByte,
        category: 'consonant',
        tipTa: tip?.ta ?? `"${grapheme}" (${fullIpa}) — தெளிவான ஒலிப்புடன் படிக்கவும்.`,
        tipEn: tip?.en ?? `"${grapheme}" (${fullIpa}) — pronounce clearly.`,
        isFocusSound: Boolean(tip?.focus),
      });
      continue;
    }

    i++;
  }

  return items;
}

/**
 * Maps Olineri's phoneme-level UTF-8 byte spans onto displayable Tamil character segments
 * so every grapheme cluster in the Aathichudi verse can be color-highlighted.
 */
export function buildCharacterHighlights(
  referenceText: string,
  phonemes: PhonemeResult[]
): CharacterHighlightSegment[] {
  if (!referenceText) return [];
  if (!phonemes || phonemes.length === 0) {
    return [{ text: referenceText, status: 'neutral', phonemes: [] }];
  }

  const utf8Map = buildUtf8ToUtf16Map(referenceText);

  // Group phonemes by their exact UTF-8 grapheme span [start, end]
  const spanMap = new Map<string, { startIdx: number; endIdx: number; phonemes: PhonemeResult[] }>();
  for (const ph of phonemes) {
    const startIdx = utf8Map.get(ph.charStartUtf8);
    const endIdx = utf8Map.get(ph.charEndUtf8);
    if (startIdx === undefined || endIdx === undefined || endIdx <= startIdx) {
      continue;
    }
    const key = `${startIdx}:${endIdx}`;
    const existing = spanMap.get(key);
    if (existing) {
      existing.phonemes.push(ph);
    } else {
      spanMap.set(key, { startIdx, endIdx, phonemes: [ph] });
    }
  }

  const sortedSpans = Array.from(spanMap.values()).sort((a, b) => a.startIdx - b.startIdx);
  const segments: CharacterHighlightSegment[] = [];
  let cursor = 0;

  for (const span of sortedSpans) {
    if (span.startIdx < cursor) continue;
    if (span.startIdx > cursor) {
      segments.push({
        text: referenceText.slice(cursor, span.startIdx),
        status: 'neutral',
        phonemes: [],
      });
    }

    const worstStatus = pickWorstStatus(span.phonemes);
    const avgScore =
      span.phonemes.reduce((acc, p) => acc + p.score, 0) / span.phonemes.length;
    const primaryPh =
      span.phonemes.find((p) => p.status !== 'correct') ?? span.phonemes[0];
    const fb = getFeedbackForPhoneme(primaryPh);

    segments.push({
      text: referenceText.slice(span.startIdx, span.endIdx),
      status: worstStatus,
      score: Math.round(avgScore),
      phonemes: span.phonemes,
      tipTa: fb.ta,
      tipEn: fb.en,
    });

    cursor = span.endIdx;
  }

  if (cursor < referenceText.length) {
    segments.push({
      text: referenceText.slice(cursor),
      status: 'neutral',
      phonemes: [],
    });
  }

  return segments;
}

function pickWorstStatus(phonemes: PhonemeResult[]): PhonemeStatus {
  const priority: Record<PhonemeStatus, number> = {
    substitution: 4,
    omission: 3,
    insertion: 2,
    uncertain: 1,
    correct: 0,
  };
  let worst: PhonemeStatus = 'correct';
  for (const p of phonemes) {
    if (priority[p.status] > priority[worst]) {
      worst = p.status;
    }
  }
  return worst;
}

export function getTamilPhonemeInventoryCount(): number {
  return phonemeInventory.phonemes.length;
}
