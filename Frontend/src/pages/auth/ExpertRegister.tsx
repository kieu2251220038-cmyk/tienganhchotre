import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import { sounds } from '../../utils/soundEffects';

export default function ExpertRegister() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    setLoading(true);
    sounds.playClick();
    try {
      await authService.registerExpert(
        email.trim(),
        username.trim(),
        password,
        displayName.trim()
      );
      sounds.playVictory();
      navigate('/expert', { replace: true });
    } catch (error: unknown) {
      sounds.playWrong();
      setErrorMsg((error as Error).message || 'Không thể tạo tài khoản chuyên gia.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'Nunito, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: '520px', backgroundColor: '#FFFFFF', borderRadius: '28px', border: '2.5px solid #6EE7B7', boxShadow: '0 20px 40px -15px rgba(5, 150, 105, 0.18)', padding: '36px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ fontSize: '52px', marginBottom: '8px' }}>👩‍🏫</div>
          <h1 style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '26px', color: '#065F46', margin: '0 0 8px', fontWeight: 800 }}>
            Đăng ký Chuyên gia giáo dục
          </h1>
          <p style={{ color: '#047857', fontSize: '14px', margin: 0 }}>
            Tạo tài khoản để thẩm định và kiểm duyệt nội dung học tập.
          </p>
        </div>

        {errorMsg && (
          <div style={{ backgroundColor: '#FEF2F2', border: '2px solid #FCA5A5', borderRadius: '14px', padding: '12px 16px', color: '#991B1B', fontSize: '13.5px', fontWeight: 700, marginBottom: '18px' }}>
            ⚠️ {errorMsg}
          </div>
        )}

        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '6px', color: '#064E3B', fontSize: '14px', fontWeight: 700 }}>
            Họ và tên chuyên gia
            <input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Ví dụ: TS. Nguyễn Minh Anh" autoComplete="name" style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: '12px', border: '2px solid #A7F3D0', fontSize: '15px', outline: 'none' }} />
          </label>

          <label style={{ display: 'grid', gap: '6px', color: '#064E3B', fontSize: '14px', fontWeight: 700 }}>
            Email chuyên gia
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="chuyengia@example.com" autoComplete="email" style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: '12px', border: '2px solid #A7F3D0', fontSize: '15px', outline: 'none' }} />
          </label>

          <label style={{ display: 'grid', gap: '6px', color: '#064E3B', fontSize: '14px', fontWeight: 700 }}>
            Tên đăng nhập
            <input required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="chuyengia_minhanh" autoComplete="username" style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: '12px', border: '2px solid #A7F3D0', fontSize: '15px', outline: 'none' }} />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <label style={{ display: 'grid', gap: '6px', color: '#064E3B', fontSize: '14px', fontWeight: 700 }}>
              Mật khẩu
              <input type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: '12px', border: '2px solid #A7F3D0', fontSize: '15px', outline: 'none' }} />
            </label>
            <label style={{ display: 'grid', gap: '6px', color: '#064E3B', fontSize: '14px', fontWeight: 700 }}>
              Nhập lại mật khẩu
              <input type="password" required minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: '12px', border: '2px solid #A7F3D0', fontSize: '15px', outline: 'none' }} />
            </label>
          </div>

          <button type="submit" disabled={loading} style={{ padding: '15px', borderRadius: '14px', border: 'none', backgroundColor: '#059669', color: '#FFFFFF', fontFamily: 'Fredoka, sans-serif', fontWeight: 800, fontSize: '16px', cursor: loading ? 'not-allowed' : 'pointer', marginTop: '6px', boxShadow: '0 4px 0 #047857' }}>
            {loading ? 'Đang tạo tài khoản...' : '🎓 Tạo tài khoản chuyên gia'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px', color: '#64748B', fontWeight: 600 }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ color: '#047857', fontWeight: 800, textDecoration: 'none' }}>
            Đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}
