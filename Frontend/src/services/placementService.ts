import API from './api';
import type { User } from '../types';

export interface PlacementQuestionOption {
  text: string;
  emoji: string;
  isCorrect: boolean;
}

export interface PlacementQuestion {
  id: number;
  lessonId?: number;
  ageGroup?: number;
  promptEn: string;
  speakText: string;
  image: string;
  hint?: string;
  options: PlacementQuestionOption[];
}

export interface PlacementRewardResult {
  starsEarned: number;
  coinsEarned: number;
  recommendedLevel: string;
  ageGroup: number;
  user: User;
  token: string;
}

export const placementService = {
  async getQuestions(): Promise<PlacementQuestion[]> {
    const response = await API.get<PlacementQuestion[]>('/placement/questions');
    if (!Array.isArray(response.data) || response.data.length === 0) {
      throw new Error('The backend did not return any placement questions.');
    }

    const isValidQuestion = (question: PlacementQuestion) => (
      Number.isInteger(question.id)
      && typeof question.promptEn === 'string'
      && typeof question.speakText === 'string'
      && typeof question.image === 'string'
      && Array.isArray(question.options)
      && question.options.length > 0
      && question.options.every((option) => (
        typeof option.text === 'string'
        && typeof option.emoji === 'string'
        && typeof option.isCorrect === 'boolean'
      ))
    );

    if (!response.data.every(isValidQuestion)) {
      throw new Error('The backend returned placement data in an unexpected format.');
    }

    return response.data;
  },

  async saveResult(userId: number, level: string, ageGroup: number, testScore: number): Promise<PlacementRewardResult> {
    const response = await API.post<PlacementRewardResult>('/auth/placement-level', {
      userId,
      level,
      ageGroup,
      testScore
    });

    if (!response.data?.user || !response.data.token) {
      throw new Error('The backend did not return the updated profile session.');
    }

    return response.data;
  }
};
