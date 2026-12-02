import '../config/env';
import nodemailer from 'nodemailer';

const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpSecure = String(process.env.SMTP_SECURE || (smtpPort === 465 ? 'true' : 'false')).toLowerCase() === 'true';
const smtpUser = (process.env.SMTP_USER || '').trim();
const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
const smtpFrom = (process.env.SMTP_FROM || smtpUser).trim();
const isPlaceholderPassword = /APP_PASSWORD_16_KY_TU|your-16-character-app-password/i.test(smtpPass);

const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: smtpUser && smtpPass ? { user: smtpUser, pass: smtpPass } : undefined
});

export const isEmailConfigured = (): boolean => Boolean(smtpUser && smtpPass && smtpFrom && !isPlaceholderPassword);

export const sendPasswordResetOtp = async (recipientEmail: string, otp: string): Promise<void> => {
    if (!isEmailConfigured()) {
        throw new Error('Backend chưa được cấu hình Gmail SMTP. Vui lòng thay SMTP_PASS bằng Gmail App Password thật trong Backend/.env.');
    }

    const passwordResetHtml = `
      <!doctype html>
      <html lang="vi">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Mã OTP đặt lại mật khẩu Kids English</title>
        </head>
        <body style="margin:0;padding:0;background-color:#F0FDF4;font-family:Arial,Helvetica,sans-serif;color:#14532D;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0FDF4;">
            <tr><td align="center" style="padding:32px 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #BBF7D0;border-radius:24px;overflow:hidden;box-shadow:0 12px 30px rgba(21,128,61,0.12);">
                <tr><td align="center" style="padding:30px 24px;background-color:#15803D;color:#FFFFFF;">
                  <div style="font-size:40px;line-height:1;margin-bottom:10px;">🦉</div>
                  <div style="font-size:26px;font-weight:800;">Kids English</div>
                  <div style="margin-top:7px;font-size:13px;color:#DCFCE7;">Học vui mỗi ngày</div>
                </td></tr>
                <tr><td style="padding:34px 38px 28px;">
                  <div style="display:inline-block;padding:7px 12px;border-radius:999px;background-color:#DCFCE7;color:#15803D;font-size:12px;font-weight:800;letter-spacing:0.6px;">BẢO MẬT TÀI KHOẢN</div>
                  <h1 style="margin:18px 0 10px;color:#14532D;font-size:28px;line-height:1.2;font-weight:800;">Đặt lại mật khẩu</h1>
                  <p style="margin:0 0 18px;color:#475569;font-size:16px;line-height:1.65;">Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Kids English.</p>
                  <p style="margin:0 0 12px;color:#334155;font-size:15px;line-height:1.6;">Mã OTP của bạn là:</p>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;"><tr>
                    <td align="center" style="padding:20px 12px;background-color:#F0FDF4;border:2px solid #86EFAC;border-radius:18px;color:#15803D;font-size:42px;line-height:1;font-weight:800;letter-spacing:11px;">${otp}</td>
                  </tr></table>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:22px;"><tr>
                    <td style="padding:14px 16px;background-color:#FFFBEB;border-left:4px solid #FACC15;color:#713F12;font-size:14px;line-height:1.6;">Mã có hiệu lực trong <strong>10 phút</strong>. Không chia sẻ mã này với người khác.</td>
                  </tr></table>
                  <p style="margin:0;color:#64748B;font-size:14px;line-height:1.6;">Nếu bạn không yêu cầu đặt lại mật khẩu, bạn có thể bỏ qua email này. Tài khoản của bạn vẫn an toàn.</p>
                </td></tr>
                <tr><td style="padding:18px 24px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;color:#94A3B8;font-size:12px;line-height:1.6;">Email tự động từ Kids English.<br />Vui lòng không trả lời email này.</td></tr>
              </table>
            </td></tr>
          </table>
        </body>
      </html>
    `;

    await transporter.sendMail({
        from: smtpFrom,
        // SMTP_USER is only the sender; the OTP goes to the user's email.
        to: recipientEmail,
        subject: 'Mã OTP đặt lại mật khẩu Kids English',
        text: `Kids English\n\nBạn vừa yêu cầu đặt lại mật khẩu.\n\nMã OTP của bạn là: ${otp}\n\nMã có hiệu lực trong 10 phút. Không chia sẻ mã này với người khác. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email này.`,
        html: passwordResetHtml
    });
};
