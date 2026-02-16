
import { READING_SPEED_WPM } from '../constants';

export function segmentScript(text: string, durationSeconds: number | null): string[] {
  if (!durationSeconds) return [text.trim()];

  // Roughly calculate words per block
  const targetWordsPerBlock = Math.floor((durationSeconds / 60) * READING_SPEED_WPM);
  
  // Split into sentences using natural boundaries
  // This regex looks for punctuation followed by space/new line
  const sentences = text.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [text];
  
  const blocks: string[] = [];
  let currentBlock = '';
  let currentWordCount = 0;

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    const sentenceWordCount = trimmedSentence.split(/\s+/).length;

    if (currentWordCount + sentenceWordCount > targetWordsPerBlock && currentBlock !== '') {
      blocks.push(currentBlock.trim());
      currentBlock = trimmedSentence;
      currentWordCount = sentenceWordCount;
    } else {
      currentBlock += ' ' + trimmedSentence;
      currentWordCount += sentenceWordCount;
    }
  }

  if (currentBlock.trim() !== '') {
    blocks.push(currentBlock.trim());
  }

  return blocks;
}
