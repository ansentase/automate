
import { VoiceOption, DurationOption } from './types';

export const VOICES: VoiceOption[] = [
  { id: 'us-male', label: 'US Male (Kore)', gender: 'Male', accent: 'US', geminiVoice: 'Kore' },
  { id: 'us-female', label: 'US Female (Puck)', gender: 'Female', accent: 'US', geminiVoice: 'Puck' },
  { id: 'uk-male', label: 'UK Male (Fenrir)', gender: 'Male', accent: 'UK', geminiVoice: 'Fenrir' },
  { id: 'uk-female', label: 'UK Female (Charon)', gender: 'Female', accent: 'UK', geminiVoice: 'Charon' },
  { id: 'neutral-modern', label: 'Neutral (Zephyr)', gender: 'Male', accent: 'Neutral', geminiVoice: 'Zephyr' },
];

export const DURATIONS: DurationOption[] = [
  { id: '30s', label: '30 Seconds', seconds: 30 },
  { id: '1m', label: '1 Minute', seconds: 60 },
  { id: '3m', label: '3 Minutes', seconds: 180 },
  { id: '5m', label: '5 Minutes', seconds: 300 },
  { id: 'full', label: 'Full Script', seconds: null },
];

export const READING_SPEED_WPM = 145; // Average speech rate
