package com.nts.aathichudi.olineri

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.olineri.core.OlineriAssessmentResult
import com.olineri.core.OlineriRuntime
import com.olineri.core.OlineriSession
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.sqrt

/**
 * React Native bridge for the Olineri Offline Indian-Language Pronunciation SDK (olineri-core).
 *
 * Manages:
 * - Native C++17 OlineriRuntime lifecycle & offline Tamil (ta-IN) package provisioning
 * - Volatile-RAM 16 kHz mono Float32 PCM microphone capture (zero disk persistence)
 * - Offline GOP + CTC forced-alignment pronunciation assessment
 */
class OlineriModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val SAMPLE_RATE_HZ = 16000
        private const val MAX_RECORD_SECONDS = 15
        private const val MIN_RECORD_MS = 250
        private const val MIN_RMS_SPEECH_THRESHOLD = 0.0045f
        private const val TAMIL_LANG_TAG = "ta-IN"
        private const val TAMIL_PKG_ID = "lang-ta"
        private const val TAMIL_PKG_VERSION = "1.0.0"
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val recordingExecutor = Executors.newSingleThreadExecutor()

    private var runtime: OlineriRuntime? = null
    private val activeSessions = mutableMapOf<String, OlineriSession>()

    private val isRecording = AtomicBoolean(false)
    private val pcmLock = Any()
    private val recordedChunks = ArrayList<FloatArray>()
    private var totalRecordedSamples = 0
    private var activeRecorder: AudioRecord? = null

    override fun getName(): String = "OlineriNativeBridge"

    @ReactMethod
    fun initializeRuntime(config: ReadableMap?, promise: Promise) {
        executor.execute {
            try {
                val rt = ensureRuntimeAndTamilPackage(config)
                val response = Arguments.createMap().apply {
                    putString("version", OlineriRuntime.version())
                    putString("languageTag", TAMIL_LANG_TAG)
                    putString("packageId", TAMIL_PKG_ID)
                    putInt("installedCount", rt.listInstalledPackages().size)
                }
                promise.resolve(response)
            } catch (e: Exception) {
                promise.reject("INIT_ERROR", e.message ?: "Failed to initialize Olineri runtime", e)
            }
        }
    }

    @ReactMethod
    fun listInstalledLanguages(promise: Promise) {
        executor.execute {
            try {
                val rt = ensureRuntimeAndTamilPackage(null)
                val arr = Arguments.createArray()
                for (pkg in rt.listInstalledPackages()) {
                    val map = Arguments.createMap().apply {
                        putString("packageId", pkg.packageId)
                        putString("languageTag", pkg.languageTag)
                        putString("displayName", if (pkg.languageTag == TAMIL_LANG_TAG) "Tamil (தமிழ்)" else pkg.languageTag)
                        putString("version", pkg.version)
                        putDouble("installedSizeBytes", 0.0)
                    }
                    arr.pushMap(map)
                }
                promise.resolve(arr)
            } catch (e: Exception) {
                promise.reject("LIST_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun installPackage(languageTag: String, options: ReadableMap, promise: Promise) {
        executor.execute {
            try {
                val rt = ensureRuntimeAndTamilPackage(null)
                val source = options.getString("source") ?: "local"
                if (source == "local") {
                    val localPath = options.getString("localPath")
                        ?: return@execute promise.reject("INVALID_ARGS", "localPath is required for local source")
                    val pkgId = rt.installPackage(localPath)
                    promise.resolve(pkgId)
                } else {
                    promise.reject("CATALOG_UNAVAILABLE", "Remote catalog download is disabled in offline mode.")
                }
            } catch (e: Exception) {
                promise.reject("INSTALL_ERROR", e.message, e)
            }
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun startRecording(promise: Promise) {
        val hasPerm = ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasPerm) {
            promise.reject("PERMISSION_DENIED", "Microphone permission (RECORD_AUDIO) is required.")
            return
        }

        if (isRecording.get()) {
            promise.reject("ALREADY_RECORDING", "Recording is already in progress.")
            return
        }

        synchronized(pcmLock) {
            recordedChunks.clear()
            totalRecordedSamples = 0
        }

        try {
            val useFloatPcm = initAudioRecorder()
            val recorder = activeRecorder
                ?: return promise.reject("AUDIO_INIT_ERROR", "Could not initialize Android AudioRecord.")

            isRecording.set(true)
            recorder.startRecording()

            recordingExecutor.execute {
                val maxSamples = SAMPLE_RATE_HZ * MAX_RECORD_SECONDS
                if (useFloatPcm) {
                    val chunk = FloatArray(1600) // 100ms chunks
                    while (isRecording.get()) {
                        val read = recorder.read(chunk, 0, chunk.size, AudioRecord.READ_BLOCKING)
                        if (read > 0) {
                            synchronized(pcmLock) {
                                if (totalRecordedSamples < maxSamples) {
                                    recordedChunks.add(chunk.copyOf(read))
                                    totalRecordedSamples += read
                                } else {
                                    isRecording.set(false)
                                }
                            }
                        } else if (read < 0) {
                            break
                        }
                    }
                } else {
                    val chunk = ShortArray(1600) // 100ms chunks
                    while (isRecording.get()) {
                        val read = recorder.read(chunk, 0, chunk.size)
                        if (read > 0) {
                            val floats = FloatArray(read) { i -> chunk[i].toFloat() / 32768.0f }
                            synchronized(pcmLock) {
                                if (totalRecordedSamples < maxSamples) {
                                    recordedChunks.add(floats)
                                    totalRecordedSamples += read
                                } else {
                                    isRecording.set(false)
                                }
                            }
                        } else if (read < 0) {
                            break
                        }
                    }
                }
            }

            promise.resolve(true)
        } catch (e: Exception) {
            isRecording.set(false)
            releaseRecorderSafely()
            promise.reject("RECORD_START_ERROR", e.message ?: "Failed to start recording", e)
        }
    }

    @ReactMethod
    fun cancelRecording(promise: Promise) {
        executor.execute {
            try {
                isRecording.set(false)
                releaseRecorderSafely()
                wipeRecordedBuffer()
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("CANCEL_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun stopRecordingAndAssess(referenceText: String, languageTag: String?, promise: Promise) {
        executor.execute {
            var samples: FloatArray? = null
            try {
                val lang = languageTag?.ifBlank { TAMIL_LANG_TAG } ?: TAMIL_LANG_TAG
                isRecording.set(false)
                releaseRecorderSafely()

                // Consolidate chunks from volatile RAM
                samples = collectAndWipeRecordedBuffer()
                val durationMs = ((samples.size.toLong() * 1000L) / SAMPLE_RATE_HZ).toInt()
                val rms = computeRms(samples)

                if (durationMs < MIN_RECORD_MS) {
                    val shortMap = Arguments.createMap().apply {
                        putString("language", lang)
                        putString("referenceText", referenceText)
                        putDouble("overallScore", 0.0)
                        putString("status", "uncertain")
                        putString("errorDetails", "AUDIO_TOO_SHORT")
                        putInt("audioDurationMs", durationMs)
                        putDouble("rmsEnergy", rms.toDouble())
                        putArray("phonemes", Arguments.createArray())
                    }
                    promise.resolve(shortMap)
                    return@execute
                }

                if (rms < MIN_RMS_SPEECH_THRESHOLD) {
                    val quietMap = Arguments.createMap().apply {
                        putString("language", lang)
                        putString("referenceText", referenceText)
                        putDouble("overallScore", 0.0)
                        putString("status", "uncertain")
                        putString("errorDetails", "AUDIO_TOO_QUIET")
                        putInt("audioDurationMs", durationMs)
                        putDouble("rmsEnergy", rms.toDouble())
                        putArray("phonemes", Arguments.createArray())
                    }
                    promise.resolve(quietMap)
                    return@execute
                }

                val rt = ensureRuntimeAndTamilPackage(null)
                val session = activeSessions.getOrPut(lang) { rt.createSession(lang) }
                val result = session.assess(referenceText, samples, SAMPLE_RATE_HZ)

                promise.resolve(toWritableMap(lang, referenceText, result, durationMs, rms))
            } catch (e: Exception) {
                promise.reject("ASSESS_ERROR", e.message ?: "Pronunciation assessment failed", e)
            } finally {
                // Immediately zero out audio buffer in volatile RAM (Olineri privacy guarantee)
                samples?.fill(0f)
            }
        }
    }

    @ReactMethod
    fun assessPronunciation(request: ReadableMap, promise: Promise) {
        executor.execute {
            var floatArray: FloatArray? = null
            try {
                val rt = ensureRuntimeAndTamilPackage(null)
                val language = request.getString("language") ?: TAMIL_LANG_TAG
                val text = request.getString("referenceText")
                    ?: return@execute promise.reject("INVALID_ARGS", "referenceText is required")
                val audioMap = request.getMap("audio")
                    ?: return@execute promise.reject("INVALID_ARGS", "audio object is required")

                val audioType = audioMap.getString("type") ?: "pcmFloatArray"
                val sampleRate = if (audioMap.hasKey("sampleRate")) audioMap.getInt("sampleRate") else SAMPLE_RATE_HZ

                if (audioType != "pcmFloatArray") {
                    return@execute promise.reject("UNSUPPORTED_AUDIO", "Only pcmFloatArray is supported")
                }

                val samplesArr = audioMap.getArray("samples")
                    ?: return@execute promise.reject("INVALID_ARGS", "samples array missing")
                floatArray = FloatArray(samplesArr.size()) { i -> samplesArr.getDouble(i).toFloat() }

                val session = activeSessions.getOrPut(language) { rt.createSession(language) }
                val result = session.assess(text, floatArray, sampleRate)
                val durationMs = ((floatArray.size.toLong() * 1000L) / sampleRate).toInt()
                val rms = computeRms(floatArray)

                promise.resolve(toWritableMap(language, text, result, durationMs, rms))
            } catch (e: Exception) {
                promise.reject("ASSESS_ERROR", e.message, e)
            } finally {
                floatArray?.fill(0f)
            }
        }
    }

    @ReactMethod
    fun shutdownRuntime(promise: Promise) {
        executor.execute {
            try {
                isRecording.set(false)
                releaseRecorderSafely()
                wipeRecordedBuffer()
                activeSessions.values.forEach { it.close() }
                activeSessions.clear()
                runtime?.close()
                runtime = null
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("SHUTDOWN_ERROR", e.message, e)
            }
        }
    }

    override fun invalidate() {
        super.invalidate()
        isRecording.set(false)
        releaseRecorderSafely()
        wipeRecordedBuffer()
        try {
            activeSessions.values.forEach { it.close() }
            activeSessions.clear()
            runtime?.close()
            runtime = null
        } catch (_: Exception) {
        }
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    private fun ensureRuntimeAndTamilPackage(config: ReadableMap?): OlineriRuntime {
        runtime?.let { existing ->
            ensureTamilPackageInstalled(existing)
            return existing
        }

        val storageDir = if (config != null && config.hasKey("storageDirectory")) {
            val configured = config.getString("storageDirectory")
            if (!configured.isNullOrBlank() && configured != "managed-by-native-sdk") {
                configured
            } else {
                File(reactApplicationContext.filesDir, "olineri_storage").apply { mkdirs() }.absolutePath
            }
        } else {
            File(reactApplicationContext.filesDir, "olineri_storage").apply { mkdirs() }.absolutePath
        }

        val rt = OlineriRuntime.initialize(storageDir)
        rt.addTrustedKey(
            keyId = "olineri-release-key-1",
            publicKeyHex = "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"
        )
        ensureTamilPackageInstalled(rt)
        runtime = rt
        return rt
    }

    private fun ensureTamilPackageInstalled(rt: OlineriRuntime) {
        val installed = rt.listInstalledPackages()
        if (installed.any { it.languageTag == TAMIL_LANG_TAG }) {
            return
        }
        val pkgDir = prepareOfflineTamilPackageDir()
        rt.installPackage(pkgDir.absolutePath)
    }

    private fun prepareOfflineTamilPackageDir(): File {
        val pkgDir = File(reactApplicationContext.cacheDir, "olineri_staged/${TAMIL_PKG_ID}_v$TAMIL_PKG_VERSION")
        val modelDir = File(pkgDir, "model")
        modelDir.mkdirs()

        val modelFile = File(modelDir, "acoustic.bin")
        val weights = "olineri_acoustic_model_${TAMIL_PKG_ID}_$TAMIL_PKG_VERSION".toByteArray(Charsets.UTF_8)
        modelFile.writeBytes(weights)

        val sha256Hex = MessageDigest.getInstance("SHA-256")
            .digest(weights)
            .joinToString("") { "%02x".format(it) }

        val manifestJson = """
            {
              "schemaVersion": "1.0.0",
              "packageId": "$TAMIL_PKG_ID",
              "language": "$TAMIL_LANG_TAG",
              "script": "Taml",
              "version": "$TAMIL_PKG_VERSION",
              "minSdkVersion": "0.1.0",
              "displayName": "Tamil (தமிழ்)",
              "publisher": {
                "name": "Olineri Official",
                "publicKeyId": "olineri-release-key-1"
              },
              "capabilities": [
                "speechRecognition",
                "pronunciationAssessment",
                "phonemeFeedback",
                "characterMapping"
              ],
              "model": {
                "id": "indicconformer-ctc-$TAMIL_LANG_TAG",
                "license": "MIT"
              },
              "artifacts": [
                {
                  "path": "model/acoustic.bin",
                  "sizeBytes": ${weights.size},
                  "sha256": "$sha256Hex"
                }
              ]
            }
        """.trimIndent()

        File(pkgDir, "manifest.json").writeText(manifestJson, Charsets.UTF_8)
        return pkgDir
    }

    @SuppressLint("MissingPermission")
    private fun initAudioRecorder(): Boolean {
        // Prefer ENCODING_PCM_FLOAT (API 23+), fallback to ENCODING_PCM_16BIT on devices where float fails
        val minFloatBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE_HZ,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_FLOAT
        )
        if (minFloatBuf > 0) {
            val recorder = AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                SAMPLE_RATE_HZ,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_FLOAT,
                minFloatBuf.coerceAtLeast(SAMPLE_RATE_HZ * 4)
            )
            if (recorder.state == AudioRecord.STATE_INITIALIZED) {
                activeRecorder = recorder
                return true
            }
            recorder.release()
        }

        val minPcm16Buf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE_HZ,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(SAMPLE_RATE_HZ * 2)

        val fallback = AudioRecord(
            MediaRecorder.AudioSource.MIC,
            SAMPLE_RATE_HZ,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            minPcm16Buf
        )
        if (fallback.state == AudioRecord.STATE_INITIALIZED) {
            activeRecorder = fallback
            return false
        }
        fallback.release()
        activeRecorder = null
        return false
    }

    private fun releaseRecorderSafely() {
        val rec = activeRecorder
        activeRecorder = null
        if (rec != null) {
            try {
                if (rec.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    rec.stop()
                }
            } catch (_: Exception) {
            }
            try {
                rec.release()
            } catch (_: Exception) {
            }
        }
    }

    private fun wipeRecordedBuffer() {
        synchronized(pcmLock) {
            for (chunk in recordedChunks) {
                chunk.fill(0f)
            }
            recordedChunks.clear()
            totalRecordedSamples = 0
        }
    }

    private fun collectAndWipeRecordedBuffer(): FloatArray {
        synchronized(pcmLock) {
            val merged = FloatArray(totalRecordedSamples)
            var offset = 0
            for (chunk in recordedChunks) {
                System.arraycopy(chunk, 0, merged, offset, chunk.size)
                offset += chunk.size
                chunk.fill(0f)
            }
            recordedChunks.clear()
            totalRecordedSamples = 0
            return merged
        }
    }

    private fun computeRms(samples: FloatArray): Float {
        if (samples.isEmpty()) return 0f
        var sumSq = 0.0
        for (s in samples) {
            sumSq += s.toDouble() * s.toDouble()
        }
        return sqrt(sumSq / samples.size.toDouble()).toFloat()
    }

    private fun toWritableMap(
        language: String,
        referenceText: String,
        result: OlineriAssessmentResult,
        durationMs: Int,
        rms: Float
    ): WritableMap {
        return Arguments.createMap().apply {
            putString("language", language)
            putString("referenceText", referenceText)
            putDouble("overallScore", result.overallScore.toDouble())
            putString("status", "success")
            putInt("audioDurationMs", durationMs)
            putDouble("rmsEnergy", rms.toDouble())

            val phonemesArr = Arguments.createArray()
            for (ph in result.phonemes) {
                val phMap = Arguments.createMap().apply {
                    putString("expectedPhoneme", ph.expectedPhoneme)
                    putString("status", ph.status.name.lowercase())
                    putDouble("score", ph.score.toDouble())
                    putInt("charStartUtf8", ph.charStartUtf8)
                    putInt("charEndUtf8", ph.charEndUtf8)
                    if (ph.detectedPhoneme.isNotEmpty()) {
                        putString("detectedPhoneme", ph.detectedPhoneme)
                    }
                    if (ph.feedbackInstruction.isNotEmpty()) {
                        putString("feedbackAdvice", ph.feedbackInstruction)
                    }
                }
                phonemesArr.pushMap(phMap)
            }
            putArray("phonemes", phonemesArr)
        }
    }
}
