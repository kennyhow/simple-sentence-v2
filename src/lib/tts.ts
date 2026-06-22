/**
 * Browser TTS using the Web Speech API.
 * Japanese voice quality varies by browser, but Chrome/Edge have good JP voices.
 */

let cachedVoices: SpeechSynthesisVoice[] | null = null;

function getVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (cachedVoices && cachedVoices.length > 0) {
      resolve(cachedVoices);
      return;
    }

    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      cachedVoices = voices;
      resolve(voices);
      return;
    }

    speechSynthesis.onvoiceschanged = () => {
      cachedVoices = speechSynthesis.getVoices();
      resolve(cachedVoices);
    };
  });
}

export async function speak(text: string, lang: string = 'ja-JP'): Promise<void> {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    console.warn('SpeechSynthesis not available');
    return;
  }

  // Cancel any ongoing speech
  speechSynthesis.cancel();

  const voices = await getVoices();

  // Find best voice: exact lang match first, then prefix match
  let voice = voices.find(v => v.lang === lang);
  if (!voice) {
    voice = voices.find(v => v.lang.startsWith(lang.split('-')[0]));
  }
  // Fallback to any Japanese voice
  if (!voice) {
    voice = voices.find(v => v.lang.startsWith('ja'));
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.85; // slightly slower for learners
  utterance.pitch = 1.0;
  if (voice) utterance.voice = voice;

  return new Promise((resolve) => {
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    speechSynthesis.speak(utterance);
  });
}
