import nodemailer from 'nodemailer';

export function isMailerConfigured() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  return Boolean(user && pass && !pass.includes('PASTE_YOUR_'));
}

export async function sendOtpEmail({ toEmail, otpCode, roleLabel }) {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = port === 465;

  if (!user || !pass || pass.includes('PASTE_YOUR_')) {
    throw new Error(
      'SMTP_USER or SMTP_PASS (16-digit Gmail App Password) is not configured in environment variables.'
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const siteName = (process.env.SITE_NAME || 'MJ Trading Hub').trim();

  await transporter.sendMail({
    from: `"${siteName}" <${user}>`,
    to: toEmail,
    subject: `${otpCode} is your ${siteName} Login OTP`,
    text: `Your ${siteName} login OTP is ${otpCode}. It is valid for 10 minutes. Access level: ${roleLabel}. If you did not request this, ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
        <h2 style="margin:0 0 8px;font-size:20px;">${siteName}</h2>
        <p style="margin:0 0 18px;color:#475569;font-size:14px;">Use this 6-digit OTP to sign in to the trading portal:</p>
        <div style="font-size:32px;font-weight:800;letter-spacing:6px;text-align:center;padding:16px;background:#eef2ff;color:#4338ca;border-radius:12px;margin-bottom:16px;">
          ${otpCode}
        </div>
        <p style="margin:0 0 8px;font-size:13px;color:#334155;"><strong>Assigned Access:</strong> ${roleLabel}</p>
        <p style="margin:0;font-size:12px;color:#64748b;">This OTP expires in 10 minutes. Do not share it with anyone.</p>
      </div>
    `,
  });
}
