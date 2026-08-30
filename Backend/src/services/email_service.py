"""
Brevo Email Service
Handles: welcome, verification, password reset, daily affirmations
Location: src/services/email_service.py
"""

import os
import httpx
from typing import Optional


BREVO_API_KEY = os.getenv("BREVO_API_KEY")
BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
FROM_EMAIL = os.getenv("FROM_EMAIL", "noreply@sanctuary.app")
FROM_NAME = os.getenv("FROM_NAME", "Sanctuary")


class EmailService:
    """Brevo transactional email service"""

    def _wrap_email_html(self, title: str, subtitle: str, body_html: str, button_text: str = None, button_url: str = None) -> str:
        button_section = ""
        if button_text and button_url:
            button_section = f"""
                <div style=\"text-align: center; margin: 28px 0;\">
                    <a href=\"{button_url}\"
                       style=\"background: #3b82f6; color: #ffffff; padding: 14px 30px; border-radius: 10px; text-decoration: none; font-size: 16px; font-weight: 600; display: inline-block;\">
                        {button_text}
                    </a>
                </div>
            """

        return f"""
        <!DOCTYPE html>
        <html lang=\"en\">
        <head>
          <meta charset=\"UTF-8\" />
          <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />
          <title>{title}</title>
        </head>
        <body style=\"margin:0;padding:0;background:#f3f4f6;color:#334155;font-family:Helvetica,Arial,sans-serif;\">
          <table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" role=\"presentation\">
            <tr>
              <td align=\"center\" style=\"padding: 24px 12px;\">
                <table width=\"620\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 24px 80px rgba(15,23,42,0.08);\">
                  <tr>
                    <td style=\"background:#1d4ed8;padding:32px 28px;text-align:center;color:#ffffff;\">
                      <h1 style=\"margin:0;font-size:32px;line-height:40px;font-weight:700;\">Sanctuary</h1>
                      <p style=\"margin:8px 0 0;font-size:16px;line-height:24px;opacity:0.88;\">{subtitle}</p>
                    </td>
                  </tr>
                  <tr>
                    <td style=\"padding:32px 34px 24px;\">
                      <h2 style=\"margin:0 0 16px;font-size:24px;line-height:32px;color:#0f172a;\">{title}</h2>
                      <div style=\"font-size:16px;line-height:28px;color:#475569;\">
                        {body_html}
                      </div>
                      {button_section}
                    </td>
                  </tr>
                  <tr>
                    <td style=\"background:#f8fafc;padding:24px 34px 32px;color:#64748b;font-size:14px;line-height:22px;\">
                      <p style=\"margin:0 0 12px;\">Need help? Reply to this email or visit our help center.</p>
                      <p style=\"margin:0;opacity:0.8;\">You received this message because you or someone using your email requested it.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        """

    async def _send(self, to_email: str, to_name: str, subject: str, html: str) -> bool:
        """Core send method — all emails go through here"""
        if not BREVO_API_KEY:
            print("⚠️ BREVO_API_KEY not set — email not sent")
            return False

        payload = {
            "sender": {"name": FROM_NAME, "email": FROM_EMAIL},
            "to": [{"email": to_email, "name": to_name}],
            "subject": subject,
            "htmlContent": html
        }

        headers = {
            "accept": "application/json",
            "content-type": "application/json",
            "api-key": BREVO_API_KEY
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    BREVO_API_URL,
                    json=payload,
                    headers=headers,
                    timeout=10.0
                )
                if response.status_code in (200, 201):
                    return True
                print(f"Brevo error {response.status_code}: {response.text}")
                return False
        except Exception as e:
            print(f"Email send failed: {e}")
            return False

    # ── WELCOME EMAIL ──────────────────────────

    async def send_welcome_email(self, to_email: str, name: str) -> bool:
        """Send welcome email after registration"""
        display_name = name or "Friend"
        subject = f"Welcome to Sanctuary, {display_name} 🙏"
        body_html = f"""
            <p style=\"margin:0 0 18px;\">
                We're honored to welcome you to Sanctuary — your private place for reflection,
                prayer, and spiritual growth.
            </p>
            <div style=\"background:#eff6ff;border-radius:14px;padding:20px 22px;margin:22px 0;\">
                <p style=\"margin:0;font-size:16px;line-height:24px;color:#1d4ed8;\">
                    “Draw near to God, and he will draw near to you.”
                </p>
                <p style=\"margin:8px 0 0;font-size:14px;color:#475569;\">— James 4:8</p>
            </div>
            <p style=\"margin:0 0 18px;\">Here are a few ways Sanctuary supports your journey:</p>
            <ul style=\"margin:0 0 24px;padding-left:20px;color:#475569;line-height:26px;\">
                <li>📖 <strong>Reflection journaling</strong> for honesty and clarity.</li>
                <li>🙏 <strong>Prayer tracking</strong> with answered prayer history.</li>
                <li>📝 <strong>Sermon notes</strong> to keep spiritual insights safe.</li>
                <li>✨ <strong>Daily affirmations</strong> to encourage your heart.</li>
            </ul>
            <p style=\"margin:0;font-size:14px;color:#64748b;\">We’re delighted you’re here. If you need help, simply reply to this email.</p>
        """
        return await self._send(
            to_email,
            display_name,
            subject,
            self._wrap_email_html(
                title=f"Welcome home, {display_name}",
                subtitle="A gentle place for your spiritual life",
                body_html=body_html,
                button_text="Open Sanctuary",
                button_url="https://example.com/login"
            )
        )

    # ── VERIFICATION EMAIL ─────────────────────

    async def send_verification_email(
        self, to_email: str, name: str, verification_link: str
    ) -> bool:
        """Send email verification"""
        display_name = name or "Friend"
        subject = "Verify your Sanctuary email"
        body_html = f"""
            <p style=\"margin:0 0 18px;\">
                Just one more step before your Sanctuary is fully ready.
            </p>
            <p style=\"margin:0 0 18px;\">Click the button below to confirm your email and start using Sanctuary securely.</p>
        """
        return await self._send(
            to_email,
            display_name,
            subject,
            self._wrap_email_html(
                title=f"Verify your email, {display_name}",
                subtitle="Secure your Sanctuary account",
                body_html=body_html,
                button_text="Verify Email",
                button_url=verification_link
            )
        )

    # ── DAILY AFFIRMATION EMAIL ────────────────

    async def send_daily_affirmation(
        self, to_email: str, name: str, affirmation_text: str,
        bible_reference: Optional[str] = None
    ) -> bool:
        """Send daily affirmation email"""
        display_name = name or "Friend"
        subject = f"Your daily affirmation ✨"
        verse_section = ""
        if bible_reference:
            verse_section = f"""
            <p style="color: #718096; font-size: 13px; text-align: center; margin-top: 8px;">
                — {bible_reference}
            </p>
            """
        html = f"""
        <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <h1 style="color: #2c5282; text-align: center;">Sanctuary</h1>

            <div style="background: white; border-radius: 12px; padding: 32px; border: 1px solid #e2e8f0;">
                <p style="color: #718096; margin: 0 0 24px;">Good morning, {display_name} 🌤️</p>

                <div style="background: #f7fafc; border-radius: 8px; padding: 24px; text-align: center; margin: 0 0 24px;">
                    <p style="color: #2d3748; font-size: 20px; font-style: italic;
                              line-height: 1.6; margin: 0;">
                        "{affirmation_text}"
                    </p>
                    {verse_section}
                </div>

                <p style="color: #4a5568; line-height: 1.7; font-size: 14px;">
                    Carry this with you today. You are seen, known, and loved.
                </p>
            </div>
        </div>
        """
        return await self._send(to_email, display_name, subject, html)

    # ── PASSWORD RESET ─────────────────────────

    async def send_password_reset(
        self, to_email: str, name: str, reset_link: str
    ) -> bool:
        """Send password reset email"""
        display_name = name or "Friend"
        subject = "Reset your Sanctuary password"
        body_html = f"""
            <p style=\"margin:0 0 18px;\">
                We received a request to reset the password for your Sanctuary account.
                Use the secure button below to choose a new password.
            </p>
            <p style=\"margin:0 0 20px;color:#64748b;font-size:14px;\">
                If you did not request this reset, no action is required.
            </p>
            <div style=\"background:#f8fafc;border-radius:14px;padding:18px 20px;margin:20px 0;\">
                <p style=\"margin:0;font-size:14px;line-height:22px;color:#475569;\">Your password reset link is valid for 60 minutes.</p>
            </div>
            <p style=\"margin:0 0 16px;font-size:14px;color:#475569;\">If the button does not work, copy and paste the link below into your browser:</p>
            <p style=\"margin:0;font-size:14px;color:#2563eb;word-break:break-all;\">{reset_link}</p>
        """
        return await self._send(
            to_email,
            display_name,
            subject,
            self._wrap_email_html(
                title="Password reset request",
                subtitle="Restore access to your Sanctuary account",
                body_html=body_html,
                button_text="Reset password",
                button_url=reset_link
            )
        )


# Export instance
email_service = EmailService()