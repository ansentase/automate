
export enum AppStatus {
  IDLE = 'IDLE',
  CLEANING = 'CLEANING',
  REVIEW = 'REVIEW',
  GENERATING = 'GENERATING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface VoiceOption {
  id: string;
  label: string;
  gender: 'Male' | 'Female';
  accent: string;
  geminiVoice: string;
}

export interface DurationOption {
  id: string;
  label: string;
  seconds: number | null; // null for full script
}

export interface AudioBlock {
  index: number;
  text: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  audioData?: Uint8Array;
}

export interface ProcessingState {
  status: AppStatus;
  error?: string;
  scriptText: string;
  blocks: AudioBlock[];
  selectedVoice: string;
  selectedDuration: string;
}
