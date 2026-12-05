import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  AssessmentRequest,
  AssessmentResult,
  InstalledLanguageInfo,
  OlineriRuntimeInfo,
  SDKInitConfig,
} from './types';

interface NativeOlineriBridge {
  initializeRuntime(config: SDKInitConfig): Promise<{
    version: string;
    languageTag: string;
    packageId: string;
    installedCount: number;
  }>;
  listInstalledLanguages(): Promise<InstalledLanguageInfo[]>;
  startRecording(): Promise<boolean>;
  cancelRecording(): Promise<boolean>;
  stopRecordingAndAssess(referenceText: string, languageTag: string): Promise<AssessmentResult>;
  assessPronunciation(request: AssessmentRequest): Promise<AssessmentResult>;
  shutdownRuntime(): Promise<boolean>;
}

const NativeBridge: NativeOlineriBridge | undefined = NativeModules?.OlineriNativeBridge;

const DEFAULT_LANGUAGE_TAG = 'ta-IN';

class OlineriService {
  private runtimeInfo: OlineriRuntimeInfo | null = null;
  private initPromise: Promise<OlineriRuntimeInfo> | null = null;

  /**
   * Returns true when the native C++17 Olineri JNI engine is linked (Android native build).
   */
  isNativeAvailable(): boolean {
    return Boolean(NativeBridge);
  }

  /**
   * Initializes the Olineri native runtime and provisions the offline Tamil (ta-IN) package.
   */
  async initialize(): Promise<OlineriRuntimeInfo> {
    if (this.runtimeInfo) {
      return this.runtimeInfo;
    }

    if (!NativeBridge) {
      this.runtimeInfo = {
        version: '0.1.0-js',
        languageTag: DEFAULT_LANGUAGE_TAG,
        packageId: 'lang-ta',
        installedCount: 1,
        isNative: false,
      };
      return this.runtimeInfo;
    }

    if (!this.initPromise) {
      this.initPromise = NativeBridge.initializeRuntime({
        storageDirectory: 'managed-by-native-sdk',
        enabledFeatures: [
          'speechRecognition',
          'pronunciationAssessment',
          'phonemeFeedback',
          'characterMapping',
        ],
        resourceLimits: {
          maxConcurrentInferenceJobs: 1,
          releaseIdleModels: true,
        },
      })
        .then((res) => {
          this.runtimeInfo = {
            version: res.version || '0.1.0',
            languageTag: res.languageTag || DEFAULT_LANGUAGE_TAG,
            packageId: res.packageId || 'lang-ta',
            installedCount: res.installedCount ?? 1,
            isNative: true,
          };
          return this.runtimeInfo;
        })
        .catch((err) => {
          this.initPromise = null;
          throw err;
        });
    }

    return this.initPromise;
  }

  /**
   * Requests microphone permission on Android before starting offline audio capture.
   */
  async ensureMicrophonePermission(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }

    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    );
    if (granted) {
      return true;
    }

    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'ஒலிவாங்கி அனுமதி (Microphone Permission)',
        message:
          'ஆத்திச்சூடி பாடல்களை உரக்கப் படித்து உச்சரிப்பை ஆஃப்லைனில் சரிபார்க்க ஒலிவாங்கி அனுமதி தேவை. உங்கள் குரல் எங்கும் சேமிக்கப்படாது.',
        buttonPositive: 'அனுமதி (Allow)',
        buttonNegative: 'வேண்டாம் (Deny)',
      }
    );

    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  /**
   * Starts capturing 16 kHz mono Float32 PCM audio in volatile RAM.
   */
  async startRecording(): Promise<void> {
    await this.initialize();

    if (!NativeBridge) {
      throw new Error(
        'Olineri native speech engine is available in the Android app build.'
      );
    }

    const hasPerm = await this.ensureMicrophonePermission();
    if (!hasPerm) {
      throw new Error('PERMISSION_DENIED');
    }

    await NativeBridge.startRecording();
  }

  /**
   * Cancels any active recording and immediately wipes audio RAM buffers.
   */
  async cancelRecording(): Promise<void> {
    if (NativeBridge) {
      await NativeBridge.cancelRecording();
    }
  }

  /**
   * Stops live microphone recording, runs offline Olineri GOP + CTC pronunciation
   * assessment on the given Tamil Aathichudi text, and wipes audio RAM buffers.
   */
  async stopRecordingAndAssess(
    referenceText: string,
    languageTag: string = DEFAULT_LANGUAGE_TAG
  ): Promise<AssessmentResult> {
    await this.initialize();

    if (!NativeBridge) {
      throw new Error(
        'Olineri native speech engine is available in the Android app build.'
      );
    }

    return await NativeBridge.stopRecordingAndAssess(referenceText, languageTag);
  }

  /**
   * Direct PCM assessment API matching @olineri/react-native-sdk.
   */
  async assessPronunciation(request: AssessmentRequest): Promise<AssessmentResult> {
    await this.initialize();
    if (!NativeBridge) {
      throw new Error('OlineriNativeBridge is not linked in this environment.');
    }
    return await NativeBridge.assessPronunciation(request);
  }

  async listInstalledLanguages(): Promise<InstalledLanguageInfo[]> {
    await this.initialize();
    if (!NativeBridge) {
      return [
        {
          packageId: 'lang-ta',
          languageTag: DEFAULT_LANGUAGE_TAG,
          displayName: 'Tamil (தமிழ்)',
          version: '1.0.0',
          installedSizeBytes: 0,
        },
      ];
    }
    return await NativeBridge.listInstalledLanguages();
  }
}

export const olineriService = new OlineriService();
export default olineriService;
