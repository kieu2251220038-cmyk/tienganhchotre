import { useState, useEffect, useMemo, useRef } from 'react';
import { adminService, getAdminErrorMessage, type AdminQuizQuestion, type AdminLesson } from '../../services/adminService';

const getStageLabel = (lesson: AdminLesson) => {
  if (String(lesson.age_group) === '3') {
    const ranges = ['A-J', 'K-T', 'U-Z'];
    return `Chặng ${lesson.topic_sort_order || 1}: ${ranges[(lesson.topic_sort_order || 1) - 1] || 'chữ cái'}`;
  }
  return `Bậc ${lesson.age_group || '?'} tuổi`;
};

type QuizAnswerForm = {
  answer_text: string;
  is_correct: boolean;
  media_id?: number | null;
  image_url?: string;
  image_data?: string;
};

const createEmptyAnswers = (): QuizAnswerForm[] => [
  { answer_text: '', is_correct: true },
  { answer_text: '', is_correct: false },
  { answer_text: '', is_correct: false },
  { answer_text: '', is_correct: false }
];

export default function QuizManager() {
  const [questions, setQuestions] = useState<AdminQuizQuestion[]>([]);
  const [lessonsList, setLessonsList] = useState<AdminLesson[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Form State for Question + 4 Answers
  const [lessonId, setLessonId] = useState(3);
  const [questionText, setQuestionText] = useState('');
  const [questionMediaId, setQuestionMediaId] = useState<number | null>(null);
  const [questionImageUrl, setQuestionImageUrl] = useState('');
  const [questionImageData, setQuestionImageData] = useState('');
  const questionImageInputRef = useRef<HTMLInputElement | null>(null);
  const [points, setPoints] = useState(10);
  const [answers, setAnswers] = useState<QuizAnswerForm[]>(createEmptyAnswers());

  const quizLessons = lessonsList.filter((lesson) => lesson.lesson_type === 'QUIZ');

  const filteredQuestions = useMemo(() => {
    const keyword = searchTerm.trim().toLocaleLowerCase();
    if (!keyword) return questions;

    return questions.filter((question) => [
      question.question_text,
      question.lesson_title,
      String(question.id),
      ...(question.answers || []).map((answer) => answer.answer_text)
    ].some((value) => String(value || '').toLocaleLowerCase().includes(keyword)));
  }, [questions, searchTerm]);

  const openCreateModal = () => {
    if (quizLessons.length === 0) {
      setMessage('⚠️ Chưa có bài học Quiz. Hãy tạo bài học QUIZ trong Quản lý Bài Học trước.');
      return;
    }
    setEditingQuestionId(null);
    setLessonId(quizLessons[0].id);
    setQuestionText('');
    setQuestionMediaId(null);
    setQuestionImageUrl('');
    setQuestionImageData('');
    setPoints(10);
    setAnswers(createEmptyAnswers());
    setShowModal(true);
  };

  const openEditModal = (question: AdminQuizQuestion) => {
    const existingAnswers = question.answers || [];
    setEditingQuestionId(question.id);
    setLessonId(question.lesson_id);
    setQuestionText(question.question_text);
    setQuestionMediaId(question.media_id || null);
    setQuestionImageUrl(question.media_url || '');
    setQuestionImageData('');
    setPoints(question.points);
    setAnswers(Array.from({ length: 4 }, (_, index) => ({
      answer_text: existingAnswers[index]?.answer_text || '',
      is_correct: Boolean(existingAnswers[index]?.is_correct === true || Number(existingAnswers[index]?.is_correct) === 1),
      media_id: existingAnswers[index]?.media_id || null,
      image_url: existingAnswers[index]?.media_url || ''
    })));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingQuestionId(null);
  };

  const loadQuestions = async () => {
    try {
      const [questionsData, lessonsData] = await Promise.all([
        adminService.getQuestions(),
        adminService.getLessons()
      ]);
      setQuestions(questionsData);
      setLessonsList(lessonsData);
      const quizLessons = lessonsData.filter((lesson) => lesson.lesson_type === 'QUIZ');
      if (quizLessons.length > 0 && !quizLessons.some((lesson) => lesson.id === lessonId)) {
        setLessonId(quizLessons[0].id);
      }
    } catch (error) {
      setMessage(getAdminErrorMessage(error, 'Không thể tải dữ liệu Quiz từ Backend.'));
    }
  };

  useEffect(() => {
    loadQuestions();
  }, []);

  const handleAnswerChange = (index: number, text: string) => {
    const updated = [...answers];
    if (updated[index]) {
      updated[index].answer_text = text;
      setAnswers(updated);
    }
  };

  const handleAnswerImageChange = (index: number, file?: File) => {
    if (!file) return;
    if (!file.type.match(/^image\/(png|jpe?g|webp|gif)$/i)) {
      setMessage('⚠️ Vui lòng chọn ảnh PNG, JPG, WEBP hoặc GIF.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('⚠️ Ảnh không được vượt quá 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setAnswers((previous) => previous.map((answer, answerIndex) => (
        answerIndex === index
          ? { ...answer, image_data: reader.result as string, image_url: '' }
          : answer
      )));
      setMessage('');
    };
    reader.readAsDataURL(file);
  };

  const handleQuestionImageChange = (file?: File) => {
    if (!file) return;
    if (!file.type.match(/^image\/(png|jpe?g|webp|gif)$/i)) {
      setMessage('⚠️ Vui lòng chọn ảnh PNG, JPG, WEBP hoặc GIF.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('⚠️ Ảnh không được vượt quá 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setQuestionImageData(reader.result);
      setQuestionImageUrl('');
      setQuestionMediaId(null);
      setMessage('');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveQuestionImage = () => {
    setQuestionMediaId(null);
    setQuestionImageUrl('');
    setQuestionImageData('');
    if (questionImageInputRef.current) {
      questionImageInputRef.current.value = '';
    }
    setMessage('');
  };

  const handleSelectCorrect = (index: number) => {
    const updated = answers.map((ans, i) => ({
      ...ans,
      is_correct: i === index
    }));
    setAnswers(updated);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim() && !questionImageData && !questionMediaId && !questionImageUrl) {
      setMessage('⚠️ Câu hỏi cần có chữ hoặc hình ảnh!');
      return;
    }
    if (answers.some((answer) => !answer.answer_text.trim() && !answer.image_data && !answer.media_id && !answer.image_url)) {
      setMessage('⚠️ Mỗi phương án cần có chữ hoặc hình ảnh!');
      return;
    }
    if (answers.filter((answer) => answer.is_correct).length !== 1) {
      setMessage('⚠️ Vui lòng chọn đúng 1 đáp án đúng!');
      return;
    }

    try {
      const payload = {
        lesson_id: lessonId,
        question_text: questionText.trim(),
        points: Number(points),
        media_id: questionMediaId,
        image_data: questionImageData || undefined,
        answers: answers.map(({ answer_text, is_correct, media_id, image_data }) => ({
          answer_text: answer_text.trim(),
          is_correct,
          media_id,
          image_data
        }))
      };
      if (editingQuestionId) {
        await adminService.updateQuestion(editingQuestionId, payload);
      } else {
        await adminService.createQuestion(payload);
      }

      setMessage(editingQuestionId ? '✅ Đã cập nhật thứ tự đáp án đúng!' : '✅ Tạo câu hỏi Quiz và 4 đáp án thành công!');
      closeModal();
      setQuestionText('');
      setQuestionMediaId(null);
      setQuestionImageUrl('');
      setQuestionImageData('');
      loadQuestions();
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage(getAdminErrorMessage(error, 'Không thể tạo câu hỏi Quiz.'));
    }
  };

  const handleDelete = async (id: number) => {
    if (window.confirm('Bạn có chắc muốn xóa câu hỏi Quiz này?')) {
      try {
        await adminService.deleteQuestion(id);
        setMessage('✅ Đã xóa câu hỏi thành công!');
        loadQuestions();
        setTimeout(() => setMessage(''), 3000);
      } catch (error) {
        setMessage(getAdminErrorMessage(error, 'Không thể xóa câu hỏi.'));
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '26px', color: '#0F172A', margin: 0, fontWeight: 800 }}>
            🎯 Quản Lý Bộ Câu Hỏi Quiz
          </h1>
          <p style={{ color: '#64748B', fontSize: '15px', marginTop: '4px' }}>
            Thiết lập câu hỏi trắc nghiệm, hình ảnh minh họa và thiết lập đáp án đúng
          </p>
        </div>

        <button
          onClick={openCreateModal}
          disabled={quizLessons.length === 0}
          style={{
            backgroundColor: quizLessons.length === 0 ? '#94A3B8' : '#0284C7',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '12px',
            padding: '12px 20px',
            fontWeight: 700,
            fontSize: '14px',
            cursor: quizLessons.length === 0 ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)'
          }}
        >
          <span>➕</span>
          <span>Tạo Câu Hỏi Mới</span>
        </button>
      </div>

      {message && (
        <div style={{
          padding: '12px 18px',
          borderRadius: '10px',
          backgroundColor: message.includes('✅') ? '#DCFCE7' : '#FEE2E2',
          color: message.includes('✅') ? '#166534' : '#991B1B',
          fontWeight: 700,
          fontSize: '14px'
        }}>
          {message}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 360px' }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '19px' }}>🔎</span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Tìm câu hỏi, đáp án hoặc bài học..."
            aria-label="Tìm kiếm câu hỏi Quiz"
            style={{ width: '100%', boxSizing: 'border-box', padding: '13px 42px', borderRadius: '14px', border: '2px solid #BFDBFE', background: '#FFFFFF', color: '#0F172A', fontSize: '15px', outline: 'none' }}
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm('')} aria-label="Xóa tìm kiếm" style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#64748B', fontSize: '22px', cursor: 'pointer', lineHeight: 1 }}>×</button>
          )}
        </div>
        <span style={{ color: '#64748B', fontWeight: 700, fontSize: '14px' }}>{filteredQuestions.length}/{questions.length} câu hỏi</span>
      </div>

      {/* Questions List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filteredQuestions.length === 0 ? (
          <div style={{ padding: '42px', textAlign: 'center', background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', color: '#64748B', fontWeight: 700 }}>
            {questions.length === 0 ? 'Chưa có câu hỏi Quiz.' : 'Không tìm thấy câu hỏi phù hợp.'}
          </div>
        ) : filteredQuestions.map((q) => (
          <div
            key={q.id}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              padding: '24px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div>
                <span style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  backgroundColor: '#EFF6FF',
                  color: '#2563EB',
                  marginRight: '8px'
                }}>
                  {q.lesson_title || `Bài học #${q.lesson_id}`}
                </span>
                <span style={{ fontSize: '13px', color: '#CA8A04', fontWeight: 700 }}>
                  ⭐ {q.points} Điểm
                </span>
                <h3 style={{ fontSize: '18px', color: '#0F172A', marginTop: '8px', margin: 0 }}>
                  {q.question_text}
                </h3>
                {q.media_url && (
                  <img
                    src={q.media_url}
                    alt="Ảnh câu hỏi"
                    style={{ width: '110px', height: '72px', objectFit: 'contain', borderRadius: '10px', border: '1px solid #DBEAFE', background: '#F8FAFC', marginTop: '10px' }}
                  />
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => openEditModal(q)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid #93C5FD',
                    backgroundColor: '#EFF6FF',
                    color: '#1D4ED8',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ✏️ Sửa đáp án
                </button>
                <button
                  onClick={() => handleDelete(q.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid #FCA5A5',
                    backgroundColor: '#FEF2F2',
                    color: '#DC2626',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  🗑️ Xóa
                </button>
              </div>
            </div>

            {/* Answers Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px'
            }}>
              {(q.answers || []).map((ans, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    backgroundColor: ans.is_correct ? '#DCFCE7' : '#F8FAFC',
                    border: `1.5px solid ${ans.is_correct ? '#86EFAC' : '#E2E8F0'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span style={{ fontWeight: 700, color: ans.is_correct ? '#166534' : '#334155', fontSize: '14px' }}>
                    {ans.answer_text}
                  </span>
                  {ans.media_url && (
                    <img
                      src={ans.media_url}
                      alt={`Đáp án ${idx + 1}`}
                      style={{ width: '52px', height: '42px', objectFit: 'contain', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF' }}
                    />
                  )}
                  {ans.is_correct ? (
                    <span style={{ color: '#166534', fontWeight: 800, fontSize: '12px' }}>✓ ĐÚNG</span>
                  ) : (
                    <span style={{ color: '#94A3B8', fontSize: '12px' }}>Sai</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Modal Tạo Câu Hỏi & 4 Đáp Án */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '24px',
            padding: '32px',
            width: '560px',
            maxWidth: '100%',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
          }}>
            <h2 style={{ fontSize: '20px', margin: '0 0 6px 0', color: '#0F172A' }}>
              {editingQuestionId ? '✏️ Sửa Câu Hỏi Quiz & Thứ Tự Đáp Án' : '➕ Thêm Câu Hỏi Quiz & Đáp Án'}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '20px' }}>
                  Nhập câu hỏi và 4 phương án, chọn 1 phương án là đáp án đúng. Có thể đổi đáp án đúng sang vị trí 1, 2, 3 hoặc 4.
            </p>

            <form onSubmit={handleSaveQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                  Nội dung câu hỏi:
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Where is the Cat? 🐱"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                  Ảnh câu hỏi (không bắt buộc):
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    ref={questionImageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => handleQuestionImageChange(e.target.files?.[0])}
                    style={{ maxWidth: '230px', fontSize: '12px' }}
                  />
                  {(questionImageData || questionImageUrl) && (
                    <>
                      <img
                        src={questionImageData || questionImageUrl}
                        alt="Ảnh câu hỏi"
                        style={{ width: '72px', height: '52px', objectFit: 'contain', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC' }}
                      />
                      <button
                        type="button"
                        onClick={handleRemoveQuestionImage}
                        style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #FCA5A5', background: '#FFF1F2', color: '#BE123C', cursor: 'pointer', fontWeight: 700, fontSize: '12px' }}
                      >
                        Xóa ảnh
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Gắn vào bài học (Lesson):
                  </label>
                  <select
                    value={lessonId}
                    onChange={(e) => setLessonId(Number(e.target.value))}
                    style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  >
                    {quizLessons.length === 0 ? (
                      <option value={0}>Chưa có bài học QUIZ để gắn câu hỏi</option>
                    ) : (
                      quizLessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {getStageLabel(l)} · {l.course_title ? `[${l.course_title}] ` : ''}
                          {l.topic_name ? `${l.topic_name} ➔ ` : ''}
                          {l.title} ({l.lesson_type})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Điểm thưởng:
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {/* 4 Answers */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>
                  4 Phương án trả lời (Tích chọn đáp án đúng):
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {answers.map((ans, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <input
                        type="radio"
                        name="correct_ans"
                        checked={ans.is_correct}
                        onChange={() => handleSelectCorrect(idx)}
                        style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                        title="Đánh dấu là đáp án đúng"
                      />
                      <input
                        type="text"
                        placeholder={`Đáp án ${idx + 1} (Ví dụ: Cat, Dog...)`}
                        value={ans.answer_text}
                        onChange={(e) => handleAnswerChange(idx, e.target.value)}
                        style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>Ảnh:</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => handleAnswerImageChange(idx, e.target.files?.[0])}
                          style={{ maxWidth: '150px', fontSize: '11px' }}
                        />
                        {(ans.image_data || ans.image_url) && (
                          <img
                            src={ans.image_data || ans.image_url}
                            alt={`Ảnh ${idx + 1}`}
                            style={{ width: '42px', height: '42px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                          />
                        )}
                      </div>
                      {ans.is_correct && (
                        <span style={{ fontSize: '12px', color: '#16A34A', fontWeight: 700 }}>
                          Đáp án đúng
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={closeModal}
                  style={{ padding: '12px 20px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFF', cursor: 'pointer', fontWeight: 600 }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  style={{ padding: '12px 28px', borderRadius: '10px', border: 'none', background: '#0284C7', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}
                >
                  {editingQuestionId ? 'Lưu thay đổi' : 'Lưu Câu Hỏi Quiz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
