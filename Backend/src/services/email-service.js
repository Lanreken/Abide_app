const apiUrl = "https://api.brevo.com/v3/smtp/email";

async function send(to, name, subject, htmlContent) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.warn("BREVO_API_KEY is not set; email not sent");
    return false;
  }
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey
    },
    body: JSON.stringify({
      sender: {
        name: process.env.FROM_NAME || "Sanctuary",
        email: process.env.FROM_EMAIL || "noreply@sanctuary.app"
      },
      to: [{ email: to, name: name || "Friend" }],
      subject,
      htmlContent
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    console.error(`Brevo error ${response.status}: ${await response.text()}`);
    return false;
  }
  return true;
}

export async function sendWelcomeEmail(to, name) {
  const displayName = name || "Friend";
  return send(
    to,
    displayName,
    `Welcome to Sanctuary, ${displayName}`,
    `<h1>Welcome home, ${displayName}</h1><p>We’re honored to welcome you to Sanctuary — your private place for reflection, prayer, and spiritual growth.</p><p>“Draw near to God, and he will draw near to you.” — James 4:8</p>`
  );
}

export async function sendPasswordReset(to, name, resetLink) {
  const displayName = name || "Friend";
  return send(
    to,
    displayName,
    "Reset your Sanctuary password",
    `<h1>Password reset request</h1><p>Hello ${displayName}, use the link below to reset your password. It expires in 60 minutes.</p><p><a href="${resetLink}">Reset password</a></p><p>If you did not request this, no action is required.</p>`
  );
}
