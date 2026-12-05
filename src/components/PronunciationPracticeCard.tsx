import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Verse } from '../types';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/haptics';
import { olineriService } from '../features/olineri/olineriService';
import {
  analyzeTamilVersePhonetics,
  buildCharacterHighlights,
} from '../features/olineri/tamilPhonetics';
import {
  AssessmentResult,
  CharacterHighlightSegment,
  TamilPhonemeGuideItem,
} from '../features/olineri/types';

interface PronunciationPracticeCardProps {
  verse: Verse;
}

type PracticeState = 'idle' | 'recording' | 'assessing' | 'result';

export const PronunciationPracticeCard: React.FC<PronunciationPracticeCardProps> = ({
  verse,
}) => {
  const { theme, settings, isDark } = useApp();

  const [practiceState, setPracticeState] = useState<PracticeState>('idle');
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recordingMs, setRecordingMs] = useState(0);
  const [showPhoneticGuide, setShowPhoneticGuide] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState<CharacterHighlightSegment | null>(null);
  const [selectedGuideItem, setSelectedGuideItem] = useState<TamilPhonemeGuideItem | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isNativeAvailable = olineriService.isNativeAvailable();

  // Compute Tamil Brahmic G2P phonetic guide for this verse
  const phoneticGuide = useMemo(
    () => analyzeTamilVersePhonetics(verse.poem),
    [verse.poem]
  );

  const focusSounds = useMemo(
    () => phoneticGuide.filter((item) => item.isFocusSound),
    [phoneticGuide]
  );

  // Map assessment phoneme UTF-8 byte offsets onto Tamil grapheme segments
  const highlightSegments = useMemo(() => {
    if (!result || result.status !== 'success') return [];
    return buildCharacterHighlights(verse.poem, result.phonemes);
  }, [verse.poem, result]);

  // Reset state whenever the user navigates to a different verse
  useEffect(() => {
    setPracticeState('idle');
    setResult(null);
    setErrorMessage(null);
    setRecordingMs(0);
    setSelectedSegment(null);
    setSelectedGuideItem(null);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      olineriService.cancelRecording().catch(() => {});
    };
  }, [verse.id]);

  // Pulse animation while recording
  useEffect(() => {
    if (practiceState === 'recording') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 550,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 550,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [practiceState, pulseAnim]);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    triggerHaptic('medium', settings.hapticsEnabled);
    setErrorMessage(null);
    setResult(null);
    setSelectedSegment(null);

    try {
      await olineriService.startRecording();
      setPracticeState('recording');
      setRecordingMs(0);
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        setRecordingMs(Date.now() - startTime);
      }, 100);
    } catch (err: unknown) {
      stopTimer();
      setPracticeState('idle');
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'PERMISSION_DENIED') {
        setErrorMessage(
          'ஒலிவாங்கி அனுமதி மறுக்கப்பட்டது. அமைப்புகளில் (Settings) ஒலிவாங்கி அனுமதியை இயக்கவும்.'
        );
      } else {
        setErrorMessage(msg);
      }
    }
  };

  const handleStopAndAssess = async () => {
    triggerHaptic('light', settings.hapticsEnabled);
    stopTimer();
    setPracticeState('assessing');

    try {
      const assessment = await olineriService.stopRecordingAndAssess(verse.poem, 'ta-IN');
      setResult(assessment);
      setPracticeState('result');

      if (assessment.status === 'uncertain') {
        if (assessment.errorDetails === 'AUDIO_TOO_SHORT') {
          setErrorMessage(
            'பதிவு மிகவும் குறுகியது. பாடலை முழுமையாக உரக்கப் படித்து பின்னர் நிறுத்தவும்.'
          );
        } else if (assessment.errorDetails === 'AUDIO_TOO_QUIET') {
          setErrorMessage(
            'குரல் தெளிவாகக் கேட்கவில்லை. ஒலிவாங்கிக்கு அருகில் தெளிவாகப் படித்து மீண்டும் முயற்சிக்கவும்.'
          );
        }
      } else if (assessment.status === 'success') {
        triggerHaptic('success', settings.hapticsEnabled);
      }
    } catch (err: unknown) {
      setPracticeState('idle');
      const msg = err instanceof Error ? err.message : 'உச்சரிப்பு மதிப்பீட்டில் பிழை ஏற்பட்டது.';
      setErrorMessage(msg);
    }
  };

  const handleCancel = async () => {
    stopTimer();
    await olineriService.cancelRecording().catch(() => {});
    setPracticeState('idle');
    setRecordingMs(0);
  };

  const getScoreColors = (score: number) => {
    if (score >= 80) {
      return {
        bg: isDark ? '#1A3324' : '#E8F6EE',
        border: isDark ? '#2E6F47' : '#8FD4AA',
        text: isDark ? '#7CE0A3' : '#1B6E3A',
        labelTa: 'மிகச் சரியான உச்சரிப்பு!',
        labelEn: 'Excellent Pronunciation',
      };
    }
    if (score >= 55) {
      return {
        bg: isDark ? '#332814' : '#FEF6E4',
        border: isDark ? '#7A5B1F' : '#E7C36F',
        text: isDark ? '#F5CC6D' : '#8F6008',
        labelTa: 'நல்ல முயற்சி! இன்னும் தெளிவாக்கலாம்',
        labelEn: 'Good Effort — Keep Practicing',
      };
    }
    return {
      bg: isDark ? '#351B1E' : '#FDECEC',
      border: isDark ? '#7F3138' : '#E59A9E',
      text: isDark ? '#F2939B' : '#A6232D',
      labelTa: 'மீண்டும் மெதுவாகப் படித்துப் பார்க்கவும்',
      labelEn: 'Try Again Slowly',
    };
  };

  const getSegmentStyle = (status: CharacterHighlightSegment['status']) => {
    switch (status) {
      case 'correct':
        return {
          backgroundColor: isDark ? '#1A3324' : '#E6F5EC',
          borderColor: isDark ? '#2E6F47' : '#96D6B0',
          color: isDark ? '#8AE6AE' : '#186A3B',
        };
      case 'substitution':
      case 'omission':
        return {
          backgroundColor: isDark ? '#351B1E' : '#FDECEC',
          borderColor: isDark ? '#8A323A' : '#E59A9E',
          color: isDark ? '#F499A1' : '#A6232D',
        };
      case 'uncertain':
      case 'insertion':
        return {
          backgroundColor: isDark ? '#332814' : '#FEF6E4',
          borderColor: isDark ? '#7A5B1F' : '#E7C36F',
          color: isDark ? '#F5CC6D' : '#8F6008',
        };
      default:
        return {
          backgroundColor: 'transparent',
          borderColor: 'transparent',
          color: theme.textPrimary,
        };
    }
  };

  const formattedSeconds = (recordingMs / 1000).toFixed(1);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.cardBackground, borderColor: theme.border },
      ]}
    >
      {/* Card Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <View style={styles.titleLine}>
            <Ionicons name="mic-outline" size={18} color={theme.primary} />
            <Text style={[styles.titleTa, { color: theme.primaryDark }]}>
              ஒலிநெறி உச்சரிப்பு பயிற்சி
            </Text>
          </View>
          <Text style={[styles.subtitleEn, { color: theme.textMuted }]}>
            Read aloud & check Tamil pronunciation • Olineri Core
          </Text>
        </View>

        <View
          style={[
            styles.offlinePill,
            { backgroundColor: theme.accentSoft, borderColor: theme.borderLight },
          ]}
        >
          <Ionicons name="shield-checkmark-outline" size={12} color={theme.accent} />
          <Text style={[styles.offlinePillText, { color: theme.accent }]}>Offline</Text>
        </View>
      </View>

      {/* Primary Mic Controls */}
      {practiceState === 'idle' || practiceState === 'result' ? (
        <TouchableOpacity
          onPress={handleStartRecording}
          disabled={!isNativeAvailable}
          style={[
            styles.recordBtn,
            {
              backgroundColor: isNativeAvailable ? theme.primary : theme.cardSurface,
              borderColor: isNativeAvailable ? theme.primary : theme.border,
              opacity: isNativeAvailable ? 1 : 0.7,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="பாடலை உரக்கப் படிக்கவும் (Speak verse aloud)"
        >
          <Ionicons
            name="mic"
            size={20}
            color={isNativeAvailable ? '#FFFFFF' : theme.textMuted}
          />
          <Text
            style={[
              styles.recordBtnText,
              { color: isNativeAvailable ? '#FFFFFF' : theme.textMuted },
            ]}
          >
            {practiceState === 'result'
              ? 'மீண்டும் படிக்கவும் (Practice Again)'
              : isNativeAvailable
                ? 'உரக்கப் படிக்கவும் (Tap to Speak)'
                : 'Android செயலியில் ஒலிப்பதிவு இயங்கும்'}
          </Text>
        </TouchableOpacity>
      ) : null}

      {practiceState === 'recording' && (
        <View style={styles.recordingControls}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }], flex: 1 }}>
            <TouchableOpacity
              onPress={handleStopAndAssess}
              style={[styles.stopBtn, { backgroundColor: '#C0392B' }]}
              accessibilityRole="button"
              accessibilityLabel="நிறுத்தி மதிப்பிடு (Stop and assess pronunciation)"
            >
              <Ionicons name="stop-circle" size={22} color="#FFFFFF" />
              <Text style={styles.recordBtnText}>
                நிறுத்தி சரிபார் • {formattedSeconds}s
              </Text>
            </TouchableOpacity>
          </Animated.View>

          <TouchableOpacity
            onPress={handleCancel}
            style={[
              styles.cancelBtn,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel="ரத்து செய் (Cancel recording)"
          >
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      {practiceState === 'assessing' && (
        <View
          style={[
            styles.assessingBox,
            { backgroundColor: theme.cardSurface, borderColor: theme.borderLight },
          ]}
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.assessingText, { color: theme.textSecondary }]}>
            ஒலிநெறி உச்சரிப்பை ஆய்வு செய்கிறது...
          </Text>
        </View>
      )}

      {/* Error / Quiet Warning */}
      {errorMessage && (
        <View
          style={[
            styles.errorBox,
            {
              backgroundColor: isDark ? '#351B1E' : '#FFF4F4',
              borderColor: isDark ? '#7F3138' : '#F0B6BA',
            },
          ]}
        >
          <Ionicons
            name="alert-circle-outline"
            size={18}
            color={isDark ? '#F2939B' : '#B52630'}
          />
          <Text style={[styles.errorText, { color: isDark ? '#F2939B' : '#8E1D26' }]}>
            {errorMessage}
          </Text>
        </View>
      )}

      {/* Assessment Result Panel */}
      {result && result.status === 'success' && (
        <View style={styles.resultSection}>
          {(() => {
            const scoreVal = Math.round(result.overallScore);
            const palette = getScoreColors(scoreVal);
            return (
              <View
                style={[
                  styles.scoreBanner,
                  { backgroundColor: palette.bg, borderColor: palette.border },
                ]}
              >
                <View style={styles.scoreBadge}>
                  <Text style={[styles.scoreNumber, { color: palette.text }]}>
                    {scoreVal}%
                  </Text>
                </View>
                <View style={styles.scoreMeta}>
                  <Text style={[styles.scoreLabelTa, { color: palette.text }]}>
                    {palette.labelTa}
                  </Text>
                  <Text style={[styles.scoreLabelEn, { color: theme.textSecondary }]}>
                    {palette.labelEn} • {result.phonemes.length} ஒலிகள் (phonemes)
                  </Text>
                </View>
              </View>
            );
          })()}

          {/* Character-Mapped Verse Highlights */}
          {highlightSegments.length > 0 && (
            <View style={styles.highlightContainer}>
              <Text style={[styles.subSectionLabel, { color: theme.textMuted }]}>
                எழுத்து வாரியான மதிப்பீடு (Tap any letter for articulatory tip):
              </Text>
              <View style={styles.segmentWrap}>
                {highlightSegments.map((seg, idx) => {
                  if (seg.status === 'neutral') {
                    return (
                      <Text
                        key={`sp-${idx}`}
                        style={[styles.neutralSpace, { color: theme.textPrimary }]}
                      >
                        {seg.text}
                      </Text>
                    );
                  }
                  const segStyle = getSegmentStyle(seg.status);
                  const isSelected = selectedSegment === seg;
                  return (
                    <TouchableOpacity
                      key={`seg-${idx}`}
                      onPress={() => {
                        triggerHaptic('light', settings.hapticsEnabled);
                        setSelectedSegment(isSelected ? null : seg);
                      }}
                      style={[
                        styles.graphemeChip,
                        {
                          backgroundColor: segStyle.backgroundColor,
                          borderColor: isSelected ? theme.primary : segStyle.borderColor,
                          borderWidth: isSelected ? 1.5 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.graphemeText, { color: segStyle.color }]}>
                        {seg.text}
                      </Text>
                      {seg.score !== undefined && (
                        <Text style={[styles.graphemeScore, { color: segStyle.color }]}>
                          {seg.score}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Selected Grapheme Feedback Detail */}
              {selectedSegment && (
                <View
                  style={[
                    styles.tipCard,
                    { backgroundColor: theme.cardSurface, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.tipHeader}>
                    <Text style={[styles.tipGrapheme, { color: theme.primaryDark }]}>
                      "{selectedSegment.text}"
                    </Text>
                    <Text style={[styles.tipIpa, { color: theme.accent }]}>
                      {selectedSegment.phonemes.map((p) => p.expectedPhoneme).join(' ')}
                    </Text>
                  </View>
                  {selectedSegment.tipTa && (
                    <Text style={[styles.tipBodyTa, { color: theme.textPrimary }]}>
                      {selectedSegment.tipTa}
                    </Text>
                  )}
                  {selectedSegment.tipEn && (
                    <Text style={[styles.tipBodyEn, { color: theme.textSecondary }]}>
                      {selectedSegment.tipEn}
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* Collapsible Tamil Phonetic Guide (Always available offline) */}
      <TouchableOpacity
        onPress={() => {
          triggerHaptic('light', settings.hapticsEnabled);
          setShowPhoneticGuide((prev) => !prev);
        }}
        style={[
          styles.guideToggle,
          { borderTopColor: theme.borderLight },
        ]}
        accessibilityRole="button"
        accessibilityLabel="ஒலிப்பு வழிகாட்டி (Toggle phonetic guide)"
      >
        <View style={styles.guideToggleLeft}>
          <Ionicons name="ear-outline" size={16} color={theme.accent} />
          <Text style={[styles.guideToggleText, { color: theme.primaryDark }]}>
            ஒலிப்பு வழிகாட்டி (Phonetic Guide • {phoneticGuide.length} அசைகள்)
          </Text>
        </View>
        <Ionicons
          name={showPhoneticGuide ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={theme.textMuted}
        />
      </TouchableOpacity>

      {showPhoneticGuide && (
        <View style={styles.guideContent}>
          {focusSounds.length > 0 && (
            <View
              style={[
                styles.focusBanner,
                { backgroundColor: theme.accentSoft, borderColor: theme.borderLight },
              ]}
            >
              <Text style={[styles.focusBannerTitle, { color: theme.primaryDark }]}>
                கவனிக்க வேண்டிய தமிழ் ஒலிகள் (Key Tamil Sounds):
              </Text>
              <Text style={[styles.focusBannerList, { color: theme.textSecondary }]}>
                {focusSounds.map((s) => `${s.grapheme} (${s.ipa})`).join('  •  ')}
              </Text>
            </View>
          )}

          <View style={styles.guideChipRow}>
            {phoneticGuide.map((item, idx) => {
              const isSelected = selectedGuideItem === item;
              return (
                <TouchableOpacity
                  key={`g-${idx}`}
                  onPress={() => {
                    triggerHaptic('light', settings.hapticsEnabled);
                    setSelectedGuideItem(isSelected ? null : item);
                  }}
                  style={[
                    styles.guideChip,
                    {
                      backgroundColor: item.isFocusSound
                        ? theme.accentSoft
                        : theme.cardSurface,
                      borderColor: isSelected
                        ? theme.primary
                        : item.isFocusSound
                          ? theme.accent
                          : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.guideChipTa, { color: theme.primaryDark }]}>
                    {item.grapheme}
                  </Text>
                  <Text style={[styles.guideChipIpa, { color: theme.textMuted }]}>
                    {item.ipa}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedGuideItem && (
            <View
              style={[
                styles.tipCard,
                { backgroundColor: theme.cardSurface, borderColor: theme.border },
              ]}
            >
              <View style={styles.tipHeader}>
                <Text style={[styles.tipGrapheme, { color: theme.primaryDark }]}>
                  {selectedGuideItem.grapheme}
                </Text>
                <Text style={[styles.tipIpa, { color: theme.accent }]}>
                  {selectedGuideItem.ipa}
                </Text>
              </View>
              <Text style={[styles.tipBodyTa, { color: theme.textPrimary }]}>
                {selectedGuideItem.tipTa}
              </Text>
              <Text style={[styles.tipBodyEn, { color: theme.textSecondary }]}>
                {selectedGuideItem.tipEn}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 14,
  },
  titleBlock: {
    flex: 1,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleTa: {
    fontSize: 15,
    fontWeight: '800',
  },
  subtitleEn: {
    fontSize: 11,
    marginTop: 2,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  offlinePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  recordBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  recordingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cancelBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  assessingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
  resultSection: {
    marginTop: 14,
  },
  scoreBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  scoreBadge: {
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNumber: {
    fontSize: 22,
    fontWeight: '900',
  },
  scoreMeta: {
    flex: 1,
  },
  scoreLabelTa: {
    fontSize: 14,
    fontWeight: '800',
  },
  scoreLabelEn: {
    fontSize: 11,
    marginTop: 2,
  },
  highlightContainer: {
    marginTop: 12,
  },
  subSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
  },
  segmentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  neutralSpace: {
    fontSize: 16,
    paddingHorizontal: 2,
  },
  graphemeChip: {
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  graphemeText: {
    fontSize: 17,
    fontWeight: '800',
  },
  graphemeScore: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  tipCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  tipGrapheme: {
    fontSize: 16,
    fontWeight: '800',
  },
  tipIpa: {
    fontSize: 13,
    fontWeight: '700',
  },
  tipBodyTa: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
  tipBodyEn: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  guideToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  guideToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  guideToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  guideContent: {
    marginTop: 12,
  },
  focusBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  focusBannerTitle: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 3,
  },
  focusBannerList: {
    fontSize: 12,
    lineHeight: 18,
  },
  guideChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  guideChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  guideChipTa: {
    fontSize: 15,
    fontWeight: '800',
  },
  guideChipIpa: {
    fontSize: 10,
    marginTop: 1,
  },
});
