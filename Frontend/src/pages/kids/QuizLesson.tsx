import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { courseService } from '../../services/courseService';
import { progressService, type LessonRewardResult, type QuizAttemptInput } from '../../services/progressService';
import { authService } from '../../services/authService';
import type { Question, Answer, Vocabulary } from '../../types';
import { cancelSpeech, speakBilingual, sounds } from '../../utils/soundEffects';
import { getVocabularyDisplayImage, getVocabularyFallbackImage } from '../../utils/vocabularyVisuals';
import RewardPopup from '../../components/RewardPopup';
import CoinRewardVisual from '../../components/CoinRewardVisual';
import FireworksCelebration from '../../components/FireworksCelebration';

const isCorrectAnswer = (answer: Answer) => answer.is_correct === true || Number(answer.is_correct) === 1;

const shuffleAnswers = (answers: Answer[] = []): Answer[] => {
  const shuffled = [...answers];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const shuffleQuestionAnswers = (question: Question): Question => ({
  ...question,
  answers: shuffleAnswers(question.answers)
});

const getBilingualQuestionText = (questionText: string): { english: string; vietnamese: string } => {
  const text = questionText.trim();
  const separatorIndex = text.search(/[:：]/);
  if (separatorIndex >= 0) {
    return {
      english: text.slice(0, separatorIndex).trim(),
      vietnamese: text.slice(separatorIndex + 1).trim()
    };
  }

  const slashParts = text.split(/\s*[\/]\s*/);
  if (slashParts.length >= 2) {
    return { english: slashParts[0].trim(), vietnamese: slashParts.slice(1).join(' / ').trim() };
  }

  return { english: text, vietnamese: '' };
};

const normalizeVocabularyWord = (value?: string | null): string => (
  String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ')
);

const getQuestionVocabulary = (
  question: Pick<Question, 'question_text' | 'answers' | 'vocabulary_word'>,
  vocabularies: Vocabulary[]
): Vocabulary | undefined => {
  const correctAnswer = question.answers?.find(isCorrectAnswer);
  const exactWords = [question.vocabulary_word, correctAnswer?.answer_text]
    .map(normalizeVocabularyWord)
    .filter(Boolean);

  const exactMatch = vocabularies.find((vocabulary) => (
    exactWords.includes(normalizeVocabularyWord(vocabulary.word))
  ));
  if (exactMatch) return exactMatch;

  const questionText = normalizeVocabularyWord(question.question_text);
  const textMatch = vocabularies
    .filter((vocabulary) => normalizeVocabularyWord(vocabulary.word).length > 1)
    .sort((left, right) => right.word.length - left.word.length)
    .find((vocabulary) => questionText.includes(normalizeVocabularyWord(vocabulary.word)));

  return textMatch || vocabularies[0];
};

const createQuizSessionId = (): string => (
  `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
);

export default function QuizLesson() {
  const { lessonId = '3' } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [vocabularies, setVocabularies] = useState<Vocabulary[]>([]);
  const [quizLoading, setQuizLoading] = useState(true);
  const [quizLoadError, setQuizLoadError] = useState('');
  const [originalQuestions, setOriginalQuestions] = useState<Question[]>([]);
  const [retryQuestionIds, setRetryQuestionIds] = useState<Record<number, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<Answer | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [wrongAnswerWasRetry, setWrongAnswerWasRetry] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [reward, setReward] = useState<LessonRewardResult | null>(null);
  const [coinReward, setCoinReward] = useState<number | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const quizSessionIdRef = useRef('');
  const quizAttemptsRef = useRef<QuizAttemptInput[]>([]);
  const attemptIndexRef = useRef(0);

  useEffect(() => {
    setQuizLoading(true);
    setQuizLoadError('');
    setQuestions([]);
    setVocabularies([]);
    setReward(null);
    setCoinReward(null);
    quizSessionIdRef.current = createQuizSessionId();
    quizAttemptsRef.current = [];
    attemptIndexRef.current = 0;
    void progressService.getLessonRewardPreview(Number(lessonId))
      .then((preview) => setCoinReward(preview.coinsEarned))
      .catch(() => setCoinReward(null));
    courseService.getLessonDetail(Number(lessonId))
      .then((res) => {
        if (res.questions && res.questions.length > 0) {
          setVocabularies(res.vocabularies || []);
          setQuestions(res.questions.map(shuffleQuestionAnswers));
          setOriginalQuestions(res.questions);
          setCurrentIndex(0);
          setRetryQuestionIds({});
          return;
        }
        setQuizLoadError('Bài Quiz này chưa có câu hỏi được tạo và duyệt.');
      })
      .catch(() => {
        setQuizLoadError('Bài Quiz chưa được chuyên gia duyệt hoặc chưa có nội dung.');
      })
      .finally(() => setQuizLoading(false));
  }, [lessonId]);

  const currentQ = questions[currentIndex] || {
    question_text: 'Where is the Cat? 🐱',
    points: 10,
    answers: [
      { id: 1, answer_text: 'Cat', media_url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=500&auto=format&fit=crop', is_correct: true },
      { id: 2, answer_text: 'Dog', media_url: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=500&auto=format&fit=crop', is_correct: false },
      { id: 3, answer_text: 'Bird', media_url: 'https://images.unsplash.com/photo-1522926193341-e9ffd686c60f?w=500&auto=format&fit=crop', is_correct: false },
      { id: 4, answer_text: 'Elephant', media_url: 'https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?w=500&auto=format&fit=crop', is_correct: false }
    ]
  };
  const bilingualQuestion = getBilingualQuestionText(currentQ.question_text);
  const questionVocabulary = getQuestionVocabulary(currentQ, vocabularies);
  const promptImage = questionVocabulary
    ? getVocabularyDisplayImage(
      questionVocabulary.word,
      questionVocabulary.image_url,
      questionVocabulary.meaning_vi
    )
    : currentQ.vocabulary_image_url
      || (currentQ.vocabulary_word ? getVocabularyFallbackImage(currentQ.vocabulary_word) : '');

  const handlePronounceQuestion = () => {
    sounds.playClick();
    void speakBilingual(bilingualQuestion.english, '');
  };

  const handleSelectAnswer = (ans: Answer) => {
    if (isAnswered) return;
    if (ans.answer_text?.trim()) void speakBilingual(ans.answer_text, '');
    setSelectedAnswer(ans);
    setIsAnswered(true);
    setWrongAnswerWasRetry(false);

    if (Number.isInteger(currentQ.id) && Number.isInteger(ans.id)) {
      quizAttemptsRef.current.push({
        attemptIndex: attemptIndexRef.current,
        questionId: currentQ.id,
        selectedAnswerId: ans.id
      });
      attemptIndexRef.current += 1;
    }

    if (isCorrectAnswer(ans)) {
      sounds.playCorrect();
      setCelebrationKey((key) => key + 1);
      setShowCelebration(true);
      setScore((prev) => prev + (currentQ.points || 10));
    } else {
      sounds.playWrong();
      const questionKey = currentQ.id || -1;
      const alreadyRetried = Boolean(retryQuestionIds[questionKey]);
      setWrongAnswerWasRetry(alreadyRetried);

      // Đưa câu sai vào cuối lượt hiện tại đúng một lần để bé được ôn lại.
      if (!alreadyRetried) {
        setRetryQuestionIds((previous) => ({ ...previous, [questionKey]: true }));
        setQuestions((previous) => [...previous, shuffleQuestionAnswers(currentQ)]);
      }
    }
  };

  const handleNextQuestion = async () => {
    sounds.playClick();
    cancelSpeech();
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedAnswer(null);
      setIsAnswered(false);
      setWrongAnswerWasRetry(false);
    } else {
      setIsFinished(true);
      const user = authService.getCurrentUser();
      try {
        await progressService.saveQuizAttempts(Number(lessonId), quizSessionIdRef.current, quizAttemptsRef.current);
      } catch (error) {
        console.error('Không thể lưu lịch sử chọn đáp án Quiz:', error);
      }
      try {
        const result = await progressService.completeLesson(user.id, Number(lessonId), score, 3);
        if (result) {
          setReward(result);
          setCoinReward(result.coinsEarned);
        }
      } catch (error) {
        console.error('Không thể lưu hoàn thành Quiz:', error);
      }
    }
  };

  const handleRestart = () => {
    sounds.playClick();
    cancelSpeech();
    setCurrentIndex(0);
    setQuestions(originalQuestions.map(shuffleQuestionAnswers));
    setRetryQuestionIds({});
    setSelectedAnswer(null);
    setIsAnswered(false);
    setWrongAnswerWasRetry(false);
    setScore(0);
    setIsFinished(false);
    quizSessionIdRef.current = createQuizSessionId();
    quizAttemptsRef.current = [];
    attemptIndexRef.current = 0;
  };

  if (quizLoading || quizLoadError || questions.length === 0) {
    return (
      <div style={{ maxWidth: '860px', margin: '0 auto' }}>
        <div className="card-kid" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>{quizLoading ? '⏳' : '🎯'}</div>
          <h2 style={{ color: '#1E293B', marginBottom: '12px' }}>
            {quizLoading ? 'Đang tải Quiz...' : 'Quiz chưa có nội dung'}
          </h2>
          <p style={{ color: '#64748B', fontSize: '16px', marginBottom: '24px' }}>
            {quizLoadError || 'Bài Quiz này chưa có câu hỏi được chuyên gia duyệt.'}
          </p>
          <button onClick={() => navigate('/dashboard')} className="btn-kid btn-primary" style={{ padding: '12px 24px' }}>
            ← Về lộ trình học
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '26px' }}>
      <FireworksCelebration
        visible={showCelebration}
        eventKey={celebrationKey}
        onDone={() => setShowCelebration(false)}
        coinReward={coinReward}
      />
      {/* Reward Popup */}
      {reward && (
        <RewardPopup
          reward={reward}
          lessonTitle="Quiz Trắc Nghiệm"
          useCoinImage
          onContinue={() => { setReward(null); navigate(`/dashboard?continueLessonId=${Number(lessonId)}`); }}
          onClose={() => setReward(null)}
        />
      )}
      {/* Top Header & Progress */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        padding: '16px 24px',
        borderRadius: '20px',
        border: '2px solid #E2E8F0',
        boxShadow: '0 4px 0 #E2E8F0'
      }}>
        <button
          onClick={() => navigate('/dashboard')}
          className="btn-kid btn-outline"
          style={{ padding: '8px 16px', fontSize: '14px' }}
        >
          ← Trở Về
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '18px', fontWeight: 700, color: '#1E293B' }}>
            🎯 Trắc Nghiệm Đố Vui
          </div>
          <div style={{ fontSize: '13px', color: '#64748B', fontWeight: 600 }}>
            Câu {currentIndex + 1} / {questions.length || 3}
          </div>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontFamily: 'Fredoka, sans-serif',
          fontWeight: 700,
          color: '#CA8A04',
          fontSize: '16px',
          backgroundColor: '#FEF9C3',
          padding: '6px 14px',
          borderRadius: '999px',
          border: '1.5px solid #FDE047'
        }}>
          <span>⭐</span>
          <span>{score} Điểm</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ height: '12px', backgroundColor: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
        <div style={{
          width: `${((currentIndex + 1) / (questions.length || 3)) * 100}%`,
          height: '100%',
          backgroundColor: '#3B82F6',
          transition: 'width 0.3s ease'
        }}></div>
      </div>

      {/* Finished Screen */}
      {isFinished ? (
        <div className="card-kid animate-celebrate" style={{
          textAlign: 'center',
          padding: '48px 24px',
          backgroundColor: '#EFF6FF',
          border: '3px solid #93C5FD'
        }}>
          <div style={{ fontSize: '80px', marginBottom: '16px' }}>🏆</div>
          <h2 style={{ fontSize: '32px', color: '#1E40AF', marginBottom: '8px' }}>
            Chúc Mừng Bé Đã Hoàn Thành Quiz!
          </h2>
          <p style={{ fontSize: '18px', color: '#1D4ED8', fontWeight: 600, marginBottom: '24px' }}>
            {reward || coinReward !== null
              ? <CoinRewardVisual amount={reward?.coinsEarned ?? coinReward} size={64} />
              : <CoinRewardVisual size={64} />}
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={handleRestart}
              className="btn-kid btn-outline"
              style={{ fontSize: '16px', padding: '14px 28px' }}
            >
              🔄 Làm Lại Quiz
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-kid btn-primary"
              style={{ fontSize: '16px', padding: '14px 32px' }}
            >
              🗺️ Về Lộ Trình Học
            </button>
          </div>
        </div>
      ) : (
        /* ================= U06 - NỘI DUNG CÂU HỎI & 4 LỰA CHỌN BẰNG CHỮ ================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Question Box */}
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '3px solid #E2E8F0',
            borderRadius: '24px',
            padding: '24px',
            textAlign: 'center',
            boxShadow: '0 6px 0 #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            flexWrap: 'wrap'
          }}>
            {promptImage && (
              <div style={{
                width: '100%',
                maxWidth: '360px',
                height: '190px',
                borderRadius: '18px',
                overflow: 'hidden',
                background: 'linear-gradient(145deg, #F8FBFF 0%, #EEF6FF 100%)',
                border: '1px solid #DBEAFE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '10px'
              }}>
                <img
                  src={promptImage}
                  alt="Question picture"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            )}
            {bilingualQuestion.english && (
              <h2 style={{ fontSize: '34px', color: '#1E293B', margin: 0, lineHeight: 1.25 }}>
                {bilingualQuestion.english}
              </h2>
            )}
            {bilingualQuestion.english && (
              <button
                onClick={handlePronounceQuestion}
                className="btn-kid btn-warning"
                style={{ width: '82px', height: '82px', padding: 0, borderRadius: '50%', fontSize: '40px' }}
                title="Nghe câu hỏi"
                aria-label="Nghe câu hỏi"
              >
                🔊
              </button>
            )}
          </div>

          {/* 4 Text Choices Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '18px'
          }}>
            {(currentQ.answers || []).map((ans) => {
              const isSelected = selectedAnswer?.id === ans.id;
              let borderColor = '#E2E8F0';
              let shadowColor = '#CBD5E1';
              let bgColor = '#FFFFFF';

              if (isAnswered) {
                if (isCorrectAnswer(ans)) {
                  borderColor = '#22C55E';
                  shadowColor = '#16A34A';
                  bgColor = '#DCFCE7';
                } else if (isSelected) {
                  borderColor = '#EF4444';
                  shadowColor = '#DC2626';
                  bgColor = '#FEE2E2';
                }
              } else if (isSelected) {
                borderColor = '#3B82F6';
                shadowColor = '#2563EB';
                bgColor = '#EFF6FF';
              }

              return (
                <div
                  key={ans.id}
                  onClick={() => handleSelectAnswer(ans)}
                  style={{
                    backgroundColor: bgColor,
                    border: `3px solid ${borderColor}`,
                    boxShadow: `0 6px 0 ${shadowColor}`,
                    borderRadius: '24px',
                    minHeight: '120px',
                    padding: '24px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isAnswered ? 'default' : 'pointer',
                    transition: 'all 0.15s ease',
                    userSelect: 'none'
                  }}
                >
                  {ans.answer_text?.trim() && (
                    <div style={{
                      width: '100%',
                      fontFamily: 'Fredoka, sans-serif',
                      fontSize: '25px',
                      fontWeight: 800,
                      color: '#1E293B',
                      textAlign: 'center'
                    }}>
                      {ans.answer_text}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Feedback Bottom Banner */}
          {isAnswered && (
            <div style={{
              backgroundColor: selectedAnswer && isCorrectAnswer(selectedAnswer) ? '#DCFCE7' : '#FEE2E2',
              border: `2.5px solid ${selectedAnswer && isCorrectAnswer(selectedAnswer) ? '#86EFAC' : '#FCA5A5'}`,
              borderRadius: '20px',
              padding: '18px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '44px' }}>
                  {selectedAnswer && isCorrectAnswer(selectedAnswer) ? '🎉' : '💡'}
                </span>
                <div>
                  <div style={{
                    fontFamily: 'Fredoka, sans-serif',
                    fontWeight: 700,
                    fontSize: '22px',
                    color: selectedAnswer && isCorrectAnswer(selectedAnswer) ? '#166534' : '#991B1B'
                  }}>
                    {selectedAnswer && isCorrectAnswer(selectedAnswer)
                      ? <CoinRewardVisual amount={coinReward} size={48} />
                      : wrongAnswerWasRetry
                      ? 'Bé đã ôn lại câu này rồi. Mình cùng cố gắng ở câu tiếp theo nhé!'
                      : 'Chưa đúng rồi! Câu này sẽ xuất hiện lại với vị trí đáp án mới để bé ghi nhớ nhé!'}
                  </div>
                  <div style={{ fontSize: '16px', color: selectedAnswer && isCorrectAnswer(selectedAnswer) ? '#15803D' : '#B91C1C', fontWeight: 600 }}>
                    {selectedAnswer && isCorrectAnswer(selectedAnswer)
                      ? ''
                      : wrongAnswerWasRetry
                      ? 'Câu này đã được ôn lại rồi.'
                      : 'Bé hãy xem lại đáp án màu xanh lá cây; lần sau các đáp án sẽ đổi vị trí.'}
                  </div>
                </div>
              </div>

              <button
                onClick={handleNextQuestion}
                className={`btn-kid ${selectedAnswer && isCorrectAnswer(selectedAnswer) ? 'btn-primary' : 'btn-danger'}`}
                aria-label={currentIndex === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}
                title={currentIndex === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}
                style={currentIndex === questions.length - 1
                  ? { padding: '14px 30px', fontSize: '18px' }
                  : { width: '86px', height: '86px', padding: 0, borderRadius: '50%', fontSize: 0, lineHeight: 1 }}
              >
                {currentIndex === questions.length - 1 ? 'Xem Kết Quả 🏆' : (
                  <span
                    aria-hidden="true"
                    style={{ display: 'inline-flex', alignItems: 'center', width: '60px', height: '28px' }}
                  >
                    <span style={{ width: '41px', height: '4px', backgroundColor: '#FFFFFF', borderRadius: '999px' }} />
                    <span style={{
                      width: 0,
                      height: 0,
                      borderTop: '13px solid transparent',
                      borderBottom: '13px solid transparent',
                      borderLeft: '19px solid #FFFFFF',
                      marginLeft: '-1px'
                    }} />
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
