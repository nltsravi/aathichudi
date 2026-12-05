import {
  analyzeTamilVersePhonetics,
  buildCharacterHighlights,
  getFeedbackForPhoneme,
  getTamilPhonemeInventoryCount,
  sliceByUtf8Offsets,
} from '../src/features/olineri/tamilPhonetics';
import { PhonemeResult } from '../src/features/olineri/types';

describe('Olineri Tamil Phonetics & Character Mapping', () => {
  test('loads Tamil phoneme inventory from vendored olineri-core', () => {
    expect(getTamilPhonemeInventoryCount()).toBeGreaterThanOrEqual(30);
  });

  test('slices Tamil Unicode text accurately using UTF-8 byte offsets', () => {
    const word = 'பழம்';
    // Each Tamil BMP code point is 3 UTF-8 bytes:
    // ப (0..3), ழ (3..6), ம் = ம (6..9) + ் (9..12)
    expect(sliceByUtf8Offsets(word, 0, 3)).toBe('ப');
    expect(sliceByUtf8Offsets(word, 3, 6)).toBe('ழ');
    expect(sliceByUtf8Offsets(word, 6, 12)).toBe('ம்');
  });

  test('analyzes Aathichudi verse into grapheme-mapped phonetic guide items', () => {
    const verse = 'அறம் செய விரும்பு';
    const guide = analyzeTamilVersePhonetics(verse);

    expect(guide.length).toBeGreaterThan(0);
    // First grapheme is அ (/ɐ/)
    expect(guide[0].grapheme).toBe('அ');
    expect(guide[0].ipa).toBe('/ɐ/');

    // Contains focus trill ற (/r/)
    const trill = guide.find((g) => g.grapheme === 'ற');
    expect(trill).toBeDefined();
    expect(trill?.isFocusSound).toBe(true);
    expect(trill?.ipa).toContain('/r/');
  });

  test('maps Olineri phoneme results back to highlighted Tamil character segments', () => {
    const text = 'பழம்';
    const phonemes: PhonemeResult[] = [
      { expectedPhoneme: '/p/', status: 'correct', score: 95, charStartUtf8: 0, charEndUtf8: 3 },
      { expectedPhoneme: '/ɐ/', status: 'correct', score: 92, charStartUtf8: 0, charEndUtf8: 3 },
      {
        expectedPhoneme: '/ɻ/',
        detectedPhoneme: '/l/',
        status: 'substitution',
        score: 42,
        charStartUtf8: 3,
        charEndUtf8: 6,
      },
      { expectedPhoneme: '/m/', status: 'correct', score: 90, charStartUtf8: 6, charEndUtf8: 12 },
    ];

    const segments = buildCharacterHighlights(text, phonemes);
    expect(segments).toHaveLength(3);
    expect(segments[0].text).toBe('ப');
    expect(segments[0].status).toBe('correct');
    expect(segments[1].text).toBe('ழ');
    expect(segments[1].status).toBe('substitution');
    expect(segments[1].tipTa).toContain('ழகரத்திற்குப் பதிலாக லகரம்');
    expect(segments[2].text).toBe('ம்');
    expect(segments[2].status).toBe('correct');
  });

  test('resolves specific Tamil & English articulatory feedback for ற vs ர', () => {
    const fb = getFeedbackForPhoneme({
      expectedPhoneme: '/r/',
      detectedPhoneme: '/ɾ/',
      status: 'substitution',
      score: 48,
      charStartUtf8: 3,
      charEndUtf8: 6,
    });
    expect(fb.ta).toContain('வல்லின றகரத்திற்குப் பதிலாக');
    expect(fb.en).toContain('trill');
  });
});
