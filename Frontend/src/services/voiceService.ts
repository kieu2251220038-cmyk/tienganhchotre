import API from './api';

const VOICE_REQUEST_TIMEOUT_MS = 10_000;

export interface VoiceServiceStatus {
  enabled: boolean;
  provider: string;
  language: string;
  model: string;
}

export interface VoiceTranscriptionResult {
  text: string;
  confidence: number | null;
  phonemeScore?: number | null;
  targetPhonemes?: string;
  recognizedPhonemes?: string;
  phonemeMethod?: string;
  provider: string;
  language: string;
  model: string;
}

export const voiceService = {
  async getStatus(): Promise<VoiceServiceStatus> {
    const response = await API.get<VoiceServiceStatus>('/voice/status');
    return response.data;
  },

  async transcribe(audio: Blob, targetText: string): Promise<VoiceTranscriptionResult> {
    const formData = new FormData();
    formData.append('audio', audio, 'speech.webm');
    formData.append('targetText', targetText);

    try {
      const response = await API.post<VoiceTranscriptionResult>('/voice/transcribe', formData, {
        timeout: VOICE_REQUEST_TIMEOUT_MS
      });
      return response.data;
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
        throw new Error('Whisper xử lý quá 10 giây. Bé hãy nói ngắn, rõ và thử lại nhé.');
      }
      const responseMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      throw new Error(responseMessage || 'Không thể kết nối Whisper cục bộ.');
    }
  }
};

export default voiceService;
