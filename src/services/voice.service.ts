import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
// `whisper.rn/index` (not bare `whisper.rn`): the package's `exports` map has no
// "." entry, only "./*", so the bare specifier makes Metro warn and fall back.
import { initWhisper, type WhisperContext } from 'whisper.rn/index';

/**
 * Voice service — on-device speech-to-text using whisper.cpp (base.en model)
 * via whisper.rn. The model is bundled into the app at build time (see
 * `assets/models/ggml-base.en.bin` + `metro.config.js`), so there is no
 * runtime download step.
 *
 * iOS-first: records true 16kHz mono linear-PCM WAV, which whisper.cpp reads
 * natively. Android support is a known follow-up (MediaRecorder can't emit
 * raw PCM/WAV directly, so a transcoding step is needed there).
 *
 * NOTE: whisper.rn and expo-audio ship native code, so a dev-client rebuild is
 * required after installing them (`npx expo prebuild` + `npx expo run:ios`).
 */

// Bundled at build time — Metro treats `.bin` as a binary asset (see metro.config.js).
const MODEL_ASSET = require('../../assets/models/ggml-base.en.bin');

let whisperContext: WhisperContext | null = null;
let initPromise: Promise<WhisperContext> | null = null;
let recorder: AudioRecorder | null = null;

// True 16kHz mono linear-PCM WAV — the format whisper.cpp expects natively.
const RECORDING_OPTIONS: RecordingOptions = {
  isMeteringEnabled: false,
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  // Only used by Android's AAC encoder; iOS linear PCM ignores bit rate.
  bitRate: 64000,
  android: {
    // Not yet supported for on-device transcription — see module docblock.
    extension: '.m4a',
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
  },
  ios: {
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/wav',
    bitsPerSecond: 256000,
  },
};

/**
 * Flattens the common + current-platform options, as `useAudioRecorder` does
 * internally. The native recorder constructor expects this flat shape.
 */
function platformRecordingOptions(options: RecordingOptions) {
  const { android, ios, web, ...common } = options;
  const platform = Platform.OS === 'ios' ? ios : Platform.OS === 'android' ? android : web;
  return { ...common, ...platform };
}

/** Stops and releases a recorder; returns the recorded file URI (if any). */
async function stopAndRelease(rec: AudioRecorder): Promise<string | null> {
  try {
    await rec.stop();
    return rec.uri;
  } finally {
    rec.release();
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }
}

/** Lazily initializes the bundled whisper context (first call only). */
async function getWhisperContext(): Promise<WhisperContext> {
  if (whisperContext) return whisperContext;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const ctx = await initWhisper({ filePath: MODEL_ASSET });
    whisperContext = ctx;
    return ctx;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

/** Pre-warms the whisper context — call early (e.g. on chat screen mount) to avoid a cold-start delay. */
export async function preloadVoiceModel(): Promise<void> {
  await getWhisperContext();
}

/** Requests microphone permission. Returns true if granted. */
export async function requestMicPermission(): Promise<boolean> {
  const { granted } = await requestRecordingPermissionsAsync();
  return granted;
}

/** Starts recording audio for voice input. Throws if permission is denied. */
export async function startRecording(): Promise<void> {
  if (recorder) {
    // Already recording — ignore duplicate start calls.
    return;
  }

  const granted = await requestMicPermission();
  if (!granted) {
    throw new Error('Microphone permission is required to use voice chat.');
  }

  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
  });

  const rec = new AudioModule.AudioRecorder(platformRecordingOptions(RECORDING_OPTIONS));
  try {
    await rec.prepareToRecordAsync();
    rec.record();
  } catch (err) {
    rec.release();
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    throw err;
  }
  recorder = rec;
}

/**
 * Stops the current recording and transcribes it with whisper.cpp.
 * Returns the transcribed text (trimmed). Returns an empty string if
 * nothing was captured.
 */
export async function stopRecordingAndTranscribe(): Promise<string> {
  if (!recorder) return '';

  const rec = recorder;
  recorder = null;

  const uri = await stopAndRelease(rec);
  if (!uri) return '';

  const ctx = await getWhisperContext();
  const { promise } = ctx.transcribe(uri, { language: 'en' });
  const { result } = await promise;

  // Clean up the temp audio file — we only need the transcript.
  FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});

  return (result ?? '').trim();
}

/** Cancels an in-progress recording without transcribing it. */
export async function cancelRecording(): Promise<void> {
  if (!recorder) return;
  const rec = recorder;
  recorder = null;
  try {
    const uri = await stopAndRelease(rec);
    if (uri) {
      FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function isRecording(): boolean {
  return recorder !== null;
}

