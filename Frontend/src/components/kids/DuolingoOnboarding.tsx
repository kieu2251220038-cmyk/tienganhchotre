import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cancelSpeech, scheduleEnglish, sounds, speakEnglish } from '../../utils/soundEffects';
import { authService } from '../../services/authService';
import { userDataService } from '../../services/userDataService';
import { placementService, type PlacementQuestion } from '../../services/placementService';
import { getVocabularyDisplayImage } from '../../utils/vocabularyVisuals';
import bookImage from '../../assets/vocabulary/book.png';
import storyImage from '../../assets/vocabulary/story.png';
import headImage from '../../assets/vocabulary/head.png';
import helloImage from '../../assets/vocabulary/hello.png';
import toyBallImage from '../../assets/vocabulary/toy-ball.png';

// ================= TYPES & INTERFACES =================
export interface LearningGoal {
  id: string;
  emoji: string;
  image: string;
  shortDesc: string;
  title: string;
  desc: string;
  badge?: string;
}

export interface DailyGoalOption {
  minutes: number;
  label: string;
  subLabel: string;
  shortSubLabel: string;
  badgeColor: string;
}

// Five Duolingo-style learning goals.
const LEARNING_GOALS: LearningGoal[] = [
  {
    id: 'grade_1',
    image: bookImage,
    shortDesc: 'Chữ cái • từ vựng cơ bản',
    emoji: '🎓',
    title: 'Sẵn sàng đến trường và đạt kết quả tốt',
    desc: 'Xây dựng nền tảng vững chắc về âm chữ cái và từ vựng trong lớp học.',
    badge: 'Phổ biến nhất'
  },
  {
    id: 'cartoons',
    image: storyImage,
    shortDesc: 'Hoạt hình, âm nhạc và truyện',
    emoji: '🎬',
    title: 'Thưởng thức hoạt hình và nhạc thiếu nhi',
    desc: 'Hiểu các chương trình, bài hát và câu chuyện yêu thích mà không cần dịch.',
    badge: 'Bé yêu thích'
  },
  {
    id: 'brain_power',
    image: headImage,
    shortDesc: 'Tư duy và kỹ năng ngôn ngữ',
    emoji: '🧠',
    title: 'Phát triển tư duy ngôn ngữ',
    desc: 'Phát triển kỹ năng ngôn ngữ trong giai đoạn quan trọng từ 3–8 tuổi.',
    badge: 'Chuyên gia đề xuất'
  },
  {
    id: 'confidence',
    image: helloImage,
    shortDesc: 'Nói tự nhiên và tự tin',
    emoji: '🌍',
    title: 'Kết bạn và giao tiếp toàn cầu',
    desc: 'Nói tiếng Anh tự nhiên, phản hồi nhanh và tự tin khi giao tiếp.'
  },
  {
    id: 'play_and_learn',
    image: toyBallImage,
    shortDesc: 'Thẻ học, trò chơi và khám phá',
    emoji: '🎮',
    title: 'Học qua vui chơi và khám phá',
    desc: 'Học bằng thẻ học và mini game trong khi nhận phần thưởng.'
  }
];

// Daily learning commitments.
const DAILY_GOALS: DailyGoalOption[] = [
  { minutes: 5, label: '5 phút / ngày', shortSubLabel: 'Bắt đầu nhẹ nhàng', subLabel: 'Bắt đầu nhẹ nhàng', badgeColor: '#10B981' },
  { minutes: 10, label: '10 phút / ngày', shortSubLabel: 'Đề xuất ⭐', subLabel: 'Đề xuất ⭐', badgeColor: '#3B82F6' },
  { minutes: 15, label: '15 phút / ngày', shortSubLabel: 'Tiếp tục cố gắng', subLabel: 'Tiếp tục cố gắng', badgeColor: '#F59E0B' },
  { minutes: 20, label: '20 phút / ngày', shortSubLabel: 'Tiến bộ vượt bậc', subLabel: 'Tiến bộ vượt bậc', badgeColor: '#EF4444' }
];

// Four lively placement questions.
export default function DuolingoOnboarding() {
  const navigate = useNavigate();

  // Steps: GOALS -> PLACEMENT_TEST -> RESULT -> CREATE_PROFILE -> SUCCESS
  const [step, setStep] = useState<'GOALS' | 'PLACEMENT_TEST' | 'RESULT' | 'CREATE_PROFILE' | 'SUCCESS'>('GOALS');
  const [placementQuestions, setPlacementQuestions] = useState<PlacementQuestion[]>([]);
  const [isLoadingPlacementQuestions, setIsLoadingPlacementQuestions] = useState(false);
  const [placementQuestionsError, setPlacementQuestionsError] = useState('');

  // Step 1: Goals
  const [selectedGoal, setSelectedGoal] = useState<string>('grade_1');
  const [dailyMinutes, setDailyMinutes] = useState<number>(10);

  // Step 2: Placement test
  const [currentQIndex, setCurrentQIndex] = useState<number>(0);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [isChecked, setIsChecked] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);

  // Step 3: Create profile
  const [childAge, setChildAge] = useState<string>('5');
  const [displayName, setDisplayName] = useState<string>('Alex');
  const [childEmail, setChildEmail] = useState<string>('');
  const [parentEmail, setParentEmail] = useState<string>('');
  const [username, setUsername] = useState<string>('bebap2026');
  const [password, setPassword] = useState<string>('123456');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Recommended level after the placement test.
  const [recommendedLevel, setRecommendedLevel] = useState<{
    age: string;
    title: string;
    desc: string;
    badgeEmoji: string;
  }>({
    age: '5',
    title: 'Cấp độ 3: Giao tiếp tự tin (5 tuổi)',
    desc: 'Bé nhận biết từ vựng rất tốt! Hãy bắt đầu với gia đình, bạn bè, trường học và câu ngắn.',
    badgeEmoji: '🐼'
  });

  // ================= STEP 1: SELECT GOAL =================
  const handleProceedToTest = async () => {
    sounds.playClick();
    setPlacementQuestionsError('');
    setIsLoadingPlacementQuestions(true);
    try {
      const questions = placementQuestions.length > 0
        ? placementQuestions
        : await placementService.getQuestions();
      setPlacementQuestions(questions);
      setStep('PLACEMENT_TEST');
      setCurrentQIndex(0);
      setSelectedOptionIndex(null);
      setIsChecked(false);
      setScore(0);
      scheduleEnglish(questions[0].speakText || questions[0].promptEn, 400);
    } catch (error) {
      setPlacementQuestionsError(error instanceof Error ? error.message : 'Không thể tải câu hỏi từ máy chủ.');
    } finally {
      setIsLoadingPlacementQuestions(false);
    }
  };

  // ================= STEP 2: PLACEMENT TEST =================
  const currentQ = placementQuestions[currentQIndex];
  const correctOption = currentQ?.options.find((option) => option.isCorrect);
  const questionImage = currentQ?.image || (correctOption
    ? getVocabularyDisplayImage(correctOption.text)
    : '');

  const speakQuestion = (question: PlacementQuestion) => {
    void speakEnglish(question.speakText || question.promptEn);
  };

  const handleSelectOption = (idx: number) => {
    if (isChecked || !currentQ) return;
    const option = currentQ.options[idx];
    if (!option) return;
    sounds.playClick();
    setSelectedOptionIndex(idx);
    void speakEnglish(option.text);
  };

  const handleCheckAnswer = () => {
    if (!currentQ || selectedOptionIndex === null) return;
    setIsChecked(true);
    const isCorrect = currentQ.options[selectedOptionIndex]?.isCorrect;

    if (isCorrect) {
      sounds.playCorrect();
      setScore(prev => prev + 1);
    } else {
      sounds.playWrong();
    }
  };

  const handleNextQuestion = () => {
    if (!currentQ) return;
    sounds.playClick();
    cancelSpeech();
    if (currentQIndex + 1 < placementQuestions.length) {
      const nextIdx = currentQIndex + 1;
      setCurrentQIndex(nextIdx);
      setSelectedOptionIndex(null);
      setIsChecked(false);
      const nextQuestion = placementQuestions[nextIdx];
      scheduleEnglish(nextQuestion.speakText || nextQuestion.promptEn, 300);
    } else {
      // Finish the test, calculate the score, and recommend a level.
      const finalScore = score + (selectedOptionIndex !== null && currentQ.options[selectedOptionIndex]?.isCorrect ? 1 : 0);
      sounds.playVictory();

      let recAge = '3';
      let recTitle = 'Cấp độ 1: Bé khám phá (3–4 tuổi)';
      let recDesc = 'Bắt đầu với chữ cái, màu sắc và những bài hát vui nhộn.';
      let recEmoji = '🐣';

      if (finalScore >= 4) {
        recAge = '7';
        recTitle = 'Cấp độ 5: Bé siêu khám phá (7–8 tuổi)';
        recDesc = 'Khả năng cảm nhận tiếng Anh tuyệt vời! Hãy khám phá hội thoại, đọc hiểu và thế giới xung quanh.';
        recEmoji = '🦁';
      } else if (finalScore >= 2) {
        recAge = '5';
        recTitle = 'Cấp độ 3: Giao tiếp tự tin (5–6 tuổi)';
        recDesc = 'Nhận biết nhanh các đồ vật hằng ngày khi học về gia đình, số đếm và câu ngắn.';
        recEmoji = '🐼';
      }

      setChildAge(recAge);
      setRecommendedLevel({
        age: recAge,
        title: recTitle,
        desc: recDesc,
        badgeEmoji: recEmoji
      });

      // Generate a suggested username.
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      setUsername(`be${recAge}_${randomSuffix}`);

      setStep('RESULT');
    }
  };

  // ================= STEP 3: CREATE PROFILE & START =================
  const handleCreateProfileAndLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();
    setErrorMsg('');

    if (!childEmail.trim() || !parentEmail.trim()) {
      setErrorMsg('Vui lòng nhập email riêng cho bé và phụ huynh.');
      return;
    }
    if (childEmail.trim().toLowerCase() === parentEmail.trim().toLowerCase()) {
      setErrorMsg('Email của bé và phụ huynh phải khác nhau.');
      return;
    }
    if (!displayName.trim()) {
      setErrorMsg('Vui lòng nhập tên của bé.');
      return;
    }
    if (!username.trim() || username.length < 3) {
      setErrorMsg('Tên đăng nhập phải có ít nhất 3 ký tự.');
      return;
    }
    if (!password.trim() || password.length < 4) {
      setErrorMsg('Mật khẩu phải có ít nhất 4 ký tự.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Register the learner account through the backend.
      const registeredUser = await authService.register(
        childEmail.trim(),
        parentEmail.trim(),
        username.trim(),
        password.trim(),
        displayName.trim(),
        childAge,
        dailyMinutes
      );

      // 2. Save the placement result and receive the server-calculated reward.
      const ageNum = Math.max(3, Math.min(8, Number(childAge) || 3));
      const placementResult = await placementService.saveResult(registeredUser.id, recommendedLevel.title, ageNum, score);
      authService.setCurrentUser(placementResult.user, placementResult.token);

      // 3. Save onboarding state and the unlocked level through the backend.
      await userDataService.updatePreferences({
        onboarding_completed: true,
        unlocked_age: ageNum
      });

      // 4. Play the success sound and show the success step.
      sounds.playVictory();
      setStep('SUCCESS');

      // 5. Go to the dashboard after the short animation.
      setTimeout(() => {
        navigate('/dashboard');
      }, 1200);
    } catch (err: unknown) {
      sounds.playWrong();
      const status = (err as { response?: { status?: number } })?.response?.status;
      setErrorMsg(status === 409
        ? 'Tên đăng nhập hoặc email đã được sử dụng. Vui lòng thử lại.'
        : 'Không thể hoàn tất hồ sơ. Vui lòng kiểm tra thông tin và thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Progress Bar calculation
  const progressPercent = step === 'GOALS' ? 15 : step === 'PLACEMENT_TEST' ? 20 + ((currentQIndex + 1) / Math.max(placementQuestions.length, 1)) * 60 : 100;

  return (
    <div style={{
      maxWidth: '1040px',
      margin: '0 auto',
      backgroundColor: '#FFFFFF',
      borderRadius: '32px',
      border: '3px solid #E5E5E5',
      boxShadow: '0 12px 0 #E2E8F0',
      overflow: 'hidden',
      position: 'relative'
    }}>
      {/* ================= DUOLINGO HEADER BAR ================= */}
      <div style={{
        padding: '18px 28px',
        borderBottom: '2px solid #F1F5F9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        backgroundColor: '#FFFFFF'
      }}>
        {/* Back / Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '32px' }}>🦉</span>
          <div>
            <div style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '20px',
              fontWeight: 800,
              color: '#58CC02',
              lineHeight: 1.1
            }}>
              Tiếng Anh cho bé
            </div>
            <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700 }}>
              Kiểm tra và học thật vui
            </div>
          </div>
        </div>

        {/* Green Progress Bar */}
        <div style={{
          flex: 1,
          maxWidth: '360px',
          height: '16px',
          backgroundColor: '#E5E5E5',
          borderRadius: '999px',
          overflow: 'hidden',
          position: 'relative'
        }}>
          <div style={{
            height: '100%',
            width: `${progressPercent}%`,
            backgroundColor: '#58CC02',
            borderRadius: '999px',
            transition: 'width 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }} />
        </div>

        {/* Login Button for Existing Users */}
        <button
          onClick={() => { sounds.playClick(); navigate('/login'); }}
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px solid #E5E5E5',
            borderRadius: '14px',
            padding: '8px 16px',
            fontFamily: 'Fredoka, sans-serif',
            fontSize: '13px',
            fontWeight: 700,
            color: '#1CB0F6',
            cursor: 'pointer',
            boxShadow: '0 2px 0 #E5E5E5'
          }}
        >
          🔑 Đã có tài khoản?
        </button>
      </div>

      {/* ================= STEP 1: LEARNING GOALS ================= */}
      {step === 'GOALS' && (
        <div style={{ padding: '36px 32px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* Mascot Greeting */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ width: '118px', height: '118px', flex: '0 0 118px', borderRadius: '28px', overflow: 'hidden', boxShadow: '0 6px 0 #D8E9F5' }} className="animate-bounce">
              <img src={helloImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            <div style={{
              backgroundColor: '#F7FEE7',
              border: '2.5px solid #84CC16',
              borderRadius: '20px',
              padding: '16px 22px',
              position: 'relative',
              boxShadow: '0 4px 0 #65A30D'
            }}>
              <h2 style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '22px',
                fontWeight: 800,
                color: '#365314',
                margin: '0 0 6px 0'
              }}>
                Bé muốn học gì nào? ✨
              </h2>
              <p style={{ margin: 0, fontSize: '15px', color: '#4D7C0F', fontWeight: 600 }}>
                Hãy chọn mục tiêu học tập nhé!
              </p>
            </div>
          </div>

          {/* Goal Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px' }}>
            {LEARNING_GOALS.map((goal) => {
              const isSelected = selectedGoal === goal.id;
              return (
                <div
                  key={goal.id}
                  onClick={() => { sounds.playClick(); setSelectedGoal(goal.id); }}
                  style={{
                    backgroundColor: isSelected ? '#F0FDF4' : '#FFFFFF',
                    border: isSelected ? '3px solid #58CC02' : '2.5px solid #E5E5E5',
                    borderRadius: '20px',
                    padding: '18px',
                    cursor: 'pointer',
                    boxShadow: isSelected ? '0 6px 0 #46A302' : '0 4px 0 #E2E8F0',
                    transform: isSelected ? 'translateY(-2px)' : 'none',
                    transition: 'all 0.15s ease',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: '350px'
                  }}
                >
                  {goal.badge && (
                    <span style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      backgroundColor: isSelected ? '#58CC02' : '#F1F5F9',
                      color: isSelected ? '#FFFFFF' : '#64748B',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: '999px'
                    }}>
                      {goal.badge}
                    </span>
                  )}
                  <div style={{
                    height: '210px',
                    margin: '-2px -2px 16px',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    backgroundColor: isSelected ? '#DCFCE7' : '#F8FAFC'
                  }}>
                    <img
                      src={goal.image}
                      alt=""
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                  <div>
                    <div style={{
                      fontFamily: 'Fredoka, sans-serif',
                      fontSize: '17px',
                      fontWeight: 800,
                      color: isSelected ? '#15803D' : '#1E293B',
                      marginBottom: '4px'
                    }}>
                      {goal.title}
                    </div>
                  </div>
                  {isSelected && (
                    <div style={{ marginTop: '10px', fontSize: '13px', fontWeight: 800, color: '#16A34A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>✓</span> Đã chọn
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Daily Goal Commitment */}
          <div style={{
            backgroundColor: '#F8FAFC',
            border: '2px solid #E2E8F0',
            borderRadius: '20px',
            padding: '24px 28px'
          }}>
            <div style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '22px',
              fontWeight: 800,
              color: '#0F172A',
              marginBottom: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span>⏱️</span> Mỗi ngày bé muốn học trong bao lâu?
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
              {DAILY_GOALS.map((dg) => {
                const isSelected = dailyMinutes === dg.minutes;
                return (
                  <button
                    key={dg.minutes}
                    type="button"
                    onClick={() => { sounds.playClick(); setDailyMinutes(dg.minutes); }}
                    style={{
                      backgroundColor: isSelected ? '#FFFFFF' : '#F1F5F9',
                      border: isSelected ? `2.5px solid ${dg.badgeColor}` : '2px solid #CBD5E1',
                      borderRadius: '16px',
                      minHeight: '82px',
                      padding: '16px 18px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      boxShadow: isSelected ? `0 4px 0 ${dg.badgeColor}` : 'none'
                    }}
                  >
                    <div style={{
                      fontFamily: 'Fredoka, sans-serif',
                      fontSize: '18px',
                      fontWeight: 800,
                      color: isSelected ? dg.badgeColor : '#334155'
                    }}>
                      {dg.label}
                    </div>
                    <div style={{ fontSize: '15px', color: '#64748B', marginTop: '4px', fontWeight: 600 }}>
                      {dg.shortSubLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Action Button */}
          {placementQuestionsError && (
            <div style={{ color: '#B91C1C', fontWeight: 700, textAlign: 'center' }}>
              {placementQuestionsError}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
            <button
              onClick={handleProceedToTest}
              disabled={isLoadingPlacementQuestions}
              style={{
                backgroundColor: '#58CC02',
                color: '#FFFFFF',
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '20px',
                fontWeight: 800,
                padding: '18px 42px',
                minWidth: '320px',
                minHeight: '68px',
                borderRadius: '20px',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 6px 0 #46A302',
                transition: 'all 0.1s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '14px'
              }}
            >
              <span>BẮT ĐẦU (+10 ⭐)</span>
              <span style={{ fontSize: '30px', lineHeight: 1, fontWeight: 900 }} aria-hidden="true">➜</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= STEP 2: PLACEMENT TEST ================= */}
      {step === 'PLACEMENT_TEST' && currentQ && (
        <div style={{ padding: '26px 32px 110px 32px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Header question status */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '14px',
              fontWeight: 800,
              color: '#0284C7',
              backgroundColor: '#E0F2FE',
              padding: '6px 14px',
              borderRadius: '999px',
              border: '1.5px solid #BAE6FD'
            }}>
              🎯 Câu hỏi {currentQIndex + 1} / {placementQuestions.length}
            </span>

            <button
              type="button"
              onClick={() => speakQuestion(currentQ)}
              style={{
                backgroundColor: '#FEF08A',
                border: '2px solid #EAB308',
                borderRadius: '999px',
                padding: '6px 16px',
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '13px',
                fontWeight: 800,
                color: '#854D0E',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 0 #CA8A04'
              }}
            >
              <span>🔊</span>
              <span>Nghe</span>
            </button>
          </div>

          {/* Question Prompt */}
          <div>
            <h2 style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '26px',
              fontWeight: 800,
              color: '#0F172A',
              margin: '0 0 6px 0',
              lineHeight: 1.25
            }}>
              {currentQ.promptEn}
            </h2>
            <div style={{
              fontSize: '18px',
              color: '#2563EB',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span>Chọn đáp án phù hợp với hình ảnh.</span>
            </div>
          </div>

          <div style={{
            alignSelf: 'center',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '999px',
            backgroundColor: '#FFF7ED',
            color: '#9A3412',
            fontSize: '18px',
            fontWeight: 700
          }}>
            <span>💡</span>
            <span>Gợi ý: {currentQ.hint || 'Hãy nhìn hình ảnh và chọn từ đúng.'}</span>
          </div>

          {/* Question Image */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: '#F8FAFC',
            borderRadius: '24px',
            border: '2px solid #E2E8F0',
            padding: '12px',
            height: '340px',
            overflow: 'hidden'
          }}>
            <img
              src={questionImage}
              alt="Illustration"
              style={{
                height: '320px',
                width: '100%',
                maxWidth: '100%',
                objectFit: 'contain',
                borderRadius: '16px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
              }}
            />
          </div>

          {/* Options Grid */}
          <div className="placement-options-grid">
            {currentQ.options.map((opt, idx) => {
              const isSelected = selectedOptionIndex === idx;
              let borderStyle = '2.5px solid #E5E5E5';
              let bgStyle = '#FFFFFF';
              let shadowStyle = '0 4px 0 #CBD5E1';

              if (isChecked) {
                if (opt.isCorrect) {
                  borderStyle = '3px solid #58CC02';
                  bgStyle = '#DCFCE7';
                  shadowStyle = '0 4px 0 #16A34A';
                } else if (isSelected && !opt.isCorrect) {
                  borderStyle = '3px solid #EF4444';
                  bgStyle = '#FEE2E2';
                  shadowStyle = '0 4px 0 #DC2626';
                }
              } else if (isSelected) {
                borderStyle = '3px solid #1CB0F6';
                bgStyle = '#F0F9FF';
                shadowStyle = '0 5px 0 #0284C7';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  disabled={isChecked}
                  style={{
                    backgroundColor: bgStyle,
                    border: borderStyle,
                    borderRadius: '20px',
                    minHeight: '154px',
                    padding: '16px',
                    cursor: isChecked ? 'default' : 'pointer',
                    boxShadow: shadowStyle,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    justifyContent: 'center',
                    textAlign: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <img
                    src={getVocabularyDisplayImage(opt.text)}
                    alt=""
                    loading="lazy"
                    style={{ width: '118px', height: '92px', objectFit: 'cover', borderRadius: '14px', display: 'block' }}
                  />
                  <div>
                    <div style={{
                      fontFamily: 'Fredoka, sans-serif',
                      fontSize: '18px',
                      fontWeight: 800,
                      color: '#0F172A'
                    }}>
                      {opt.text}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* ================= DUOLINGO BOTTOM ACTION BAR ================= */}
          <div style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '18px 32px',
            backgroundColor: !isChecked
              ? '#FFFFFF'
              : currentQ.options[selectedOptionIndex || 0]?.isCorrect
                ? '#D7FFB8'
                : '#FFDFE0',
            borderTop: !isChecked
              ? '2px solid #E5E5E5'
              : currentQ.options[selectedOptionIndex || 0]?.isCorrect
                ? '2px solid #58CC02'
                : '2px solid #EA2B2B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            zIndex: 10
          }}>
            {!isChecked ? (
              <>
                <div style={{ fontSize: '14px', color: '#64748B', fontWeight: 600 }}>
                  👉 Hãy nhìn hình ảnh và chọn từ đúng.
                </div>
                <button
                  onClick={handleCheckAnswer}
                  disabled={selectedOptionIndex === null}
                  style={{
                    backgroundColor: selectedOptionIndex !== null ? '#58CC02' : '#E5E5E5',
                    color: selectedOptionIndex !== null ? '#FFFFFF' : '#AFAFAF',
                    fontFamily: 'Fredoka, sans-serif',
                    fontSize: '17px',
                    fontWeight: 800,
                    padding: '14px 40px',
                    borderRadius: '16px',
                    border: 'none',
                    cursor: selectedOptionIndex !== null ? 'pointer' : 'not-allowed',
                    boxShadow: selectedOptionIndex !== null ? '0 5px 0 #46A302' : 'none'
                  }}
                >
                  KIỂM TRA ĐÁP ÁN
                </button>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '36px' }}>
                    {currentQ.options[selectedOptionIndex || 0]?.isCorrect ? '🎉' : '💡'}
                  </span>
                  <div>
                    <div style={{
                      fontFamily: 'Fredoka, sans-serif',
                      fontSize: '20px',
                      fontWeight: 800,
                      color: currentQ.options[selectedOptionIndex || 0]?.isCorrect ? '#2B8200' : '#EA2B2B'
                    }}>
                      {currentQ.options[selectedOptionIndex || 0]?.isCorrect
                        ? 'Chính xác!'
                        : `Gợi ý: ${currentQ.hint || 'Hãy nhìn hình ảnh và thử lại.'}`}
                    </div>
                    <div style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                      {currentQ.options[selectedOptionIndex || 0]?.isCorrect
                        ? '+10 điểm'
                        : 'Thử lại nhé!'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleNextQuestion}
                  style={{
                    backgroundColor: currentQ.options[selectedOptionIndex || 0]?.isCorrect ? '#58CC02' : '#EA2B2B',
                    color: '#FFFFFF',
                    fontFamily: 'Fredoka, sans-serif',
                    fontSize: '20px',
                    fontWeight: 800,
                    padding: '18px 54px',
                    minWidth: '160px',
                    minHeight: '60px',
                    borderRadius: '18px',
                    border: 'none',
                    cursor: 'pointer',
                    boxShadow: currentQ.options[selectedOptionIndex || 0]?.isCorrect ? '0 5px 0 #46A302' : '0 5px 0 #B91C1C'
                  }}
                >
                  {currentQIndex + 1 < placementQuestions.length ? 'TIẾP THEO ➔' : 'KẾT QUẢ 🏆'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= STEP 3: PLACEMENT RESULT ================= */}
      {step === 'RESULT' && (
        <div style={{
          padding: '40px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '24px'
        }}>
          <div style={{ fontSize: '80px', lineHeight: 1 }} className="animate-bounce">
            🏆
          </div>

          <div>
            <h2 style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '32px',
              fontWeight: 800,
              color: '#15803D',
              margin: '0 0 8px 0'
            }}>
              Bé đã hoàn thành bài kiểm tra rất tốt! 🎉
            </h2>
            <p style={{ fontSize: '16px', color: '#475569', maxWidth: '600px', margin: '0 auto', fontWeight: 600 }}>
              Bé đã trả lời đúng <strong style={{ color: '#16A34A', fontSize: '18px' }}>{score} / {placementQuestions.length}</strong> câu hỏi tiếng Anh!
            </p>
          </div>

          {/* Reward Badges */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '16px',
            backgroundColor: '#FEF9C3',
            border: '2.5px solid #FDE047',
            padding: '12px 28px',
            borderRadius: '999px',
            boxShadow: '0 4px 0 #EAB308'
          }}>
            <span style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: 800, color: '#A16207', fontSize: '16px' }}>
              ⭐ +10 Sao thưởng
            </span>
            <span style={{ color: '#CA8A04' }}>•</span>
            <span style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: 800, color: '#2563EB', fontSize: '16px' }}>
              🪙 +25 Xu thưởng
            </span>
          </div>

          {/* Recommended Level Card */}
          <div style={{
            backgroundColor: '#F0FDF4',
            border: '2.5px solid #86EFAC',
            borderRadius: '24px',
            padding: '24px 28px',
            maxWidth: '580px',
            width: '100%',
            textAlign: 'left',
            boxShadow: '0 6px 0 #BBF7D0'
          }}>
            <div style={{
              fontSize: '12px',
              fontWeight: 800,
              color: '#166534',
              textTransform: 'uppercase',
              letterSpacing: '0.8px',
              marginBottom: '6px'
            }}>
              ✨ CẤP ĐỘ HỌC ĐƯỢC ĐỀ XUẤT:
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '24px',
              fontWeight: 800,
              color: '#15803D'
            }}>
              <span>{recommendedLevel.badgeEmoji}</span>
              <span>{recommendedLevel.title}</span>
            </div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.55, margin: '10px 0 0 0', fontWeight: 500 }}>
              {recommendedLevel.desc}
            </p>
          </div>

          {/* Button to proceed to create profile */}
          <button
            onClick={() => { sounds.playClick(); setStep('CREATE_PROFILE'); }}
            style={{
              backgroundColor: '#58CC02',
              color: '#FFFFFF',
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '19px',
              fontWeight: 800,
              padding: '16px 44px',
              borderRadius: '18px',
              border: 'none',
              cursor: 'pointer',
              boxShadow: '0 6px 0 #46A302',
              marginTop: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <span>TẠO HỒ SƠ VÀ BẮT ĐẦU HỌC</span>
            <span>➔</span>
          </button>
        </div>
      )}

      {/* ================= STEP 4: CREATE PROFILE ================= */}
      {step === 'CREATE_PROFILE' && (
        <div style={{ padding: '36px 32px' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div style={{ fontSize: '48px', marginBottom: '8px' }}>👧👦✨</div>
            <h2 style={{
              fontFamily: 'Fredoka, sans-serif',
              fontSize: '28px',
              fontWeight: 800,
              color: '#0F172A',
              margin: '0 0 6px 0'
            }}>
              Tạo hồ sơ học tập cho bé
            </h2>
            <p style={{ fontSize: '15px', color: '#64748B', fontWeight: 600 }}>
              Tạo tài khoản trong một phút để lưu chuỗi ngày học, nhận phần thưởng và mở khóa kho báu!
            </p>
          </div>

          {errorMsg && (
            <div style={{
              backgroundColor: '#FEE2E2',
              border: '2px solid #FCA5A5',
              borderRadius: '16px',
              padding: '12px 18px',
              color: '#B91C1C',
              fontSize: '14px',
              fontWeight: 700,
              marginBottom: '20px',
              textAlign: 'center'
            }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <form onSubmit={handleCreateProfileAndLaunch} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {/* 1. Choose the learner's age */}
            <div>
              <label style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '15px',
                fontWeight: 800,
                color: '#1E293B',
                display: 'block',
                marginBottom: '10px'
              }}>
                🎂 1. Bé bao nhiêu tuổi? (Thông tin này giúp cá nhân hóa bài học):
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px' }}>
                {[
                  { age: '3', label: '3 tuổi', emoji: '🐣' },
                  { age: '4', label: '4 tuổi', emoji: '🐥' },
                  { age: '5', label: '5 tuổi', emoji: '🐼' },
                  { age: '6', label: '6 tuổi', emoji: '🦊' },
                  { age: '7', label: '7 tuổi', emoji: '🦁' },
                  { age: '8', label: '8 tuổi', emoji: '🚀' }
                ].map((item) => {
                  const isSelected = childAge === item.age;
                  return (
                    <button
                      key={item.age}
                      type="button"
                      onClick={() => { sounds.playClick(); setChildAge(item.age); }}
                      style={{
                        backgroundColor: isSelected ? '#EFF6FF' : '#F8FAFC',
                        border: isSelected ? '3px solid #3B82F6' : '2px solid #E2E8F0',
                        borderRadius: '16px',
                        padding: '12px 6px',
                        textAlign: 'center',
                        cursor: 'pointer',
                        boxShadow: isSelected ? '0 4px 0 #2563EB' : 'none',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ fontSize: '24px' }}>{item.emoji}</div>
                      <div style={{
                        fontFamily: 'Fredoka, sans-serif',
                        fontSize: '14px',
                        fontWeight: 800,
                        color: isSelected ? '#1D4ED8' : '#334155',
                        marginTop: '4px'
                      }}>
                        {item.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Learner name */}
            <div>
              <label style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '15px',
                fontWeight: 800,
                color: '#1E293B',
                display: 'block',
                marginBottom: '6px'
              }}>
                ⭐ 2. Tên của bé:
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => {
                  const val = e.target.value;
                  setDisplayName(val);
                  // Suggest a username automatically.
                  if (val.trim()) {
                    const clean = val.toLowerCase().replace(/[^a-z0-9]/g, '');
                    setUsername(`${clean || 'be'}${childAge}_${Math.floor(100 + Math.random() * 900)}`);
                  }
                }}
                placeholder="Ví dụ: An, Bình, Minh..."
                required
                style={{
                  width: '100%',
                  padding: '14px 18px',
                  borderRadius: '16px',
                  border: '2.5px solid #CBD5E1',
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#0F172A',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 3. Learner email */}
            <div>
              <label style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '15px',
                fontWeight: 800,
                color: '#1E293B',
                display: 'block',
                marginBottom: '6px'
              }}>
                📧 Email của bé (dùng để đăng nhập):
              </label>
              <input
                type="email"
                value={childEmail}
                onChange={(e) => setChildEmail(e.target.value)}
                placeholder="Ví dụ: be@example.com"
                required
                autoComplete="email"
                style={{
                  width: '100%',
                  padding: '14px 18px',
                  borderRadius: '16px',
                  border: '2.5px solid #CBD5E1',
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#0F172A',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 4. Parent email */}
            <div>
              <label style={{
                fontFamily: 'Fredoka, sans-serif',
                fontSize: '15px',
                fontWeight: 800,
                color: '#1E293B',
                display: 'block',
                marginBottom: '6px'
              }}>
                📧 Email phụ huynh (để liên hệ và xác minh):
              </label>
              <input
                type="email"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="Ví dụ: phuhuynh@example.com"
                required
                autoComplete="email"
                style={{
                  width: '100%',
                  padding: '14px 18px',
                  borderRadius: '16px',
                  border: '2.5px solid #CBD5E1',
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#0F172A',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* 5. Username & password */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={{
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '15px',
                  fontWeight: 800,
                  color: '#1E293B',
                  display: 'block',
                  marginBottom: '6px'
                }}>
                  👤 3. Tên đăng nhập:
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ví dụ: be2026"
                  required
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    borderRadius: '16px',
                    border: '2.5px solid #CBD5E1',
                    fontFamily: 'Fredoka, sans-serif',
                    fontSize: '16px',
                    fontWeight: 700,
                    color: '#0F172A',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '15px',
                  fontWeight: 800,
                  color: '#1E293B',
                  display: 'block',
                  marginBottom: '6px'
                }}>
                  🔒 4. Mật khẩu:
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ví dụ: 123456"
                  required
                  style={{
                    width: '100%',
                    padding: '14px 18px',
                    borderRadius: '16px',
                    border: '2.5px solid #CBD5E1',
                    fontFamily: 'Fredoka, sans-serif',
                    fontSize: '16px',
                    fontWeight: 700,
                    color: '#0F172A',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            {/* Submit Button */}
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  backgroundColor: '#58CC02',
                  color: '#FFFFFF',
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '19px',
                  fontWeight: 800,
                  padding: '16px 52px',
                  borderRadius: '18px',
                  border: 'none',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  boxShadow: '0 6px 0 #46A302',
                  opacity: isSubmitting ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <span>{isSubmitting ? 'ĐANG TẠO HỒ SƠ... ⏳' : '🎉 HOÀN TẤT HỒ SƠ VÀ BẮT ĐẦU HỌC!'}</span>
                {!isSubmitting && <span>➔</span>}
              </button>

              <button
                type="button"
                onClick={() => { sounds.playClick(); navigate('/login'); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#1CB0F6',
                  fontFamily: 'Fredoka, sans-serif',
                  fontSize: '14px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline'
                }}
              >
                Đã có tài khoản? Đăng nhập tại đây
              </button>

            </div>
          </form>
        </div>
      )}

      {/* ================= STEP 5: SUCCESS ================= */}
      {step === 'SUCCESS' && (
        <div style={{
          padding: '60px 32px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '20px'
        }}>
          <div style={{ fontSize: '80px' }} className="animate-bounce">
            🚀
          </div>
          <h2 style={{
            fontFamily: 'Fredoka, sans-serif',
            fontSize: '32px',
            fontWeight: 800,
            color: '#15803D',
            margin: 0
          }}>
            Chào mừng {displayName}! 🎉
          </h2>
          <p style={{ fontSize: '18px', color: '#475569', fontWeight: 600 }}>
            Lộ trình học cấp độ {childAge} dành riêng cho bé đã sẵn sàng. Đang chuyển đến lớp học...
          </p>
          <div style={{
            width: '60px',
            height: '60px',
            border: '6px solid #DCFCE7',
            borderTop: '6px solid #58CC02',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        </div>
      )}
    </div>
  );
}
