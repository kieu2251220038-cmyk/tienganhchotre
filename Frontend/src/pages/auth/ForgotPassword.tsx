import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import { sounds } from '../../utils/soundEffects';

function getRoleHome(role: string): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'PARENT') return '/parent';
  if (role === 'EXPERT') return '/expert';
  return '/dashboard';
}

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await authService.requestPasswordReset(email.trim());
      setStep('reset');
      setSuccessMsg(`Mã OTP đã được gửi tới ${email.trim()}. Vui lòng kiểm tra đúng hộp thư của email này.`);
      sounds.playVictory();
    } catch (error: unknown) {
      sounds.playWrong();
      setErrorMsg((error as Error).message || 'Không thể gửi mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    setLoading(true);
    try {
      const user = await authService.resetPassword(email.trim(), otp.trim(), newPassword);
      sounds.playVictory();
      setSuccessMsg('Đổi mật khẩu thành công. Đang chuyển vào giao diện chính...');
      window.setTimeout(() => navigate(getRoleHome(user.role), { replace: true }), 500);
    } catch (error: unknown) {
      sounds.playWrong();
      setErrorMsg((error as Error).message || 'Không thể đổi mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '14px 16px',
    borderRadius: '14px',
    border: '2px solid #BBF7D0',
    backgroundColor: '#FFFFFF',
    color: '#14532D',
    fontSize: '16px',
    outline: 'none'
  };
  const labelStyle = {
    display: 'grid',
    gap: '8px',
    color: '#166534',
    fontWeight: 800,
    fontSize: '14px'
  };
  const primaryButtonStyle = {
    width: '100%',
    padding: '15px 18px',
    borderRadius: '14px',
    border: 'none',
    background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
    color: '#FFFFFF',
    fontFamily: 'Fredoka, sans-serif',
    fontWeight: 800,
    fontSize: '16px',
    cursor: loading ? 'not-allowed' : 'pointer',
    boxShadow: '0 5px 0 #15803D',
    opacity: loading ? 0.7 : 1
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #F0FDF4 0%, #FFFFFF 52%, #DCFCE7 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      fontFamily: 'Nunito, sans-serif'
    }}>
      <style>{`
        @media (max-width: 760px) {
          .forgot-password-shell { grid-template-columns: 1fr !important; }
          .forgot-password-aside { padding: 30px 22px !important; }
          .forgot-password-main { padding: 30px 22px 26px !important; }
        }
      `}</style>
      <div style={{
        width: '100%',
        maxWidth: '920px',
        display: 'grid',
        gridTemplateColumns: 'minmax(260px, 0.82fr) minmax(320px, 1.18fr)',
        backgroundColor: '#FFFFFF',
        borderRadius: '32px',
        overflow: 'hidden',
        border: '2px solid #BBF7D0',
        boxShadow: '0 22px 55px rgba(21, 128, 61, 0.16)'
      }} className="forgot-password-shell">
        <aside style={{
          padding: '40px 32px',
          background: 'linear-gradient(160deg, #16A34A 0%, #15803D 58%, #166534 100%)',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '28px'
        }} className="forgot-password-aside">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '32px' }}>
              <span style={{ fontSize: '38px' }}>🦉</span>
              <div>
                <div style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '22px', fontWeight: 800 }}>Kids English</div>
                <div style={{ fontSize: '12px', color: '#DCFCE7', fontWeight: 700 }}>Học vui mỗi ngày</div>
              </div>
            </div>
            <div style={{
              width: '130px',
              height: '130px',
              margin: '0 auto 28px',
              borderRadius: '36px',
              backgroundColor: 'rgba(255,255,255,0.16)',
              border: '2px solid rgba(255,255,255,0.42)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '70px',
              boxShadow: '0 14px 0 rgba(20, 83, 45, 0.24)'
            }}>
              {step === 'email' ? '✉️' : '🔐'}
            </div>
            <h2 style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '28px', lineHeight: 1.15, margin: '0 0 12px', textAlign: 'center' }}>
              {step === 'email' ? 'Lấy lại mật khẩu thật dễ dàng!' : 'Tạo mật khẩu mới thôi nào!'}
            </h2>
            <p style={{ margin: 0, color: '#DCFCE7', lineHeight: 1.65, fontSize: '15px', textAlign: 'center' }}>
              {step === 'email'
                ? 'Nhập email của bé hoặc phụ huynh để nhận mã OTP an toàn.'
                : 'Nhập mã OTP trong email và chọn một mật khẩu mới cho tài khoản.'}
            </p>
          </div>

          <div style={{ display: 'grid', gap: '12px' }}>
            {[['email', '1', 'Nhận mã OTP'], ['reset', '2', 'Tạo mật khẩu mới']].map(([key, number, label]) => {
              const active = step === key;
              return (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '12px', opacity: active ? 1 : 0.58 }}>
                  <span style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.2)',
                    color: active ? '#15803D' : '#FFFFFF',
                    fontWeight: 900
                  }}>{number}</span>
                  <span style={{ fontWeight: 800 }}>{label}</span>
                </div>
              );
            })}
          </div>
        </aside>

        <main style={{ padding: '42px 42px 34px', backgroundColor: '#FFFFFF' }} className="forgot-password-main">
          <div style={{ marginBottom: '26px' }}>
            <div style={{ color: '#16A34A', fontWeight: 900, fontSize: '13px', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '8px' }}>
              BẢO MẬT TÀI KHOẢN
            </div>
            <h1 style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '32px', color: '#14532D', margin: '0 0 8px', fontWeight: 800 }}>
              Đặt lại mật khẩu
            </h1>
            <p style={{ color: '#64748B', fontSize: '15px', lineHeight: 1.55, margin: 0 }}>
              {step === 'email' ? 'Nhận mã OTP qua email để tiếp tục.' : `Mã OTP đã được gửi tới ${email.trim()}.`}
            </p>
          </div>

          {errorMsg && (
            <div role="alert" style={{ backgroundColor: '#FEF2F2', border: '1.5px solid #FCA5A5', borderRadius: '14px', padding: '12px 14px', color: '#B91C1C', fontSize: '13px', fontWeight: 700, marginBottom: '18px' }}>
              ⚠️ {errorMsg}
            </div>
          )}
          {successMsg && (
            <div role="status" style={{ backgroundColor: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: '14px', padding: '12px 14px', color: '#166534', fontSize: '13px', fontWeight: 700, marginBottom: '18px' }}>
              ✅ {successMsg}
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleRequestOtp} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <label style={labelStyle}>
                Email đăng ký
                <input
                  type="email"
                  name="password-reset-email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Nhập email đã đăng ký"
                  autoComplete="off"
                  style={inputStyle}
                />
              </label>
              <button type="submit" disabled={loading} style={primaryButtonStyle}>
                {loading ? 'Đang gửi mã OTP...' : '📩 Gửi mã OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label style={labelStyle}>
                Mã OTP gồm 6 số
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  autoComplete="one-time-code"
                  style={{ ...inputStyle, textAlign: 'center', fontSize: '28px', letterSpacing: '10px', fontWeight: 900, color: '#15803D' }}
                />
              </label>
              <label style={labelStyle}>
                Mật khẩu mới
                <input type="password" required minLength={6} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Ít nhất 6 ký tự" autoComplete="new-password" style={inputStyle} />
              </label>
              <label style={labelStyle}>
                Nhập lại mật khẩu mới
                <input type="password" required minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Nhập lại mật khẩu" autoComplete="new-password" style={inputStyle} />
              </label>
              <button type="submit" disabled={loading} style={primaryButtonStyle}>
                {loading ? 'Đang cập nhật...' : '🔓 Đổi mật khẩu và đăng nhập'}
              </button>
              <button type="button" disabled={loading} onClick={() => { setStep('email'); setOtp(''); setErrorMsg(''); setSuccessMsg(''); }} style={{ border: 'none', background: 'none', color: '#16A34A', fontWeight: 800, cursor: loading ? 'not-allowed' : 'pointer', padding: '4px' }}>
                Dùng email khác / gửi lại mã
              </button>
            </form>
          )}

          <div style={{ textAlign: 'center', marginTop: '28px', paddingTop: '20px', borderTop: '1px solid #DCFCE7', fontSize: '14px' }}>
            <Link to="/login" style={{ color: '#15803D', fontWeight: 800, textDecoration: 'none' }}>
              Quay lại đăng nhập
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
