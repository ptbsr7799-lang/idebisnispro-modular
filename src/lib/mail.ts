import tls from "node:tls";

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} belum dikonfigurasi.`);
  return value;
}

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

/** Minimal SMTP client khusus koneksi implicit TLS (port 465), tanpa dependency tambahan. */
async function sendSmtpMail(to: string, subject: string, html: string) {
  const host = requiredEnv("SMTP_HOST");
  const port = Number(process.env.SMTP_PORT || 465);
  const user = requiredEnv("SMTP_USER");
  const password = requiredEnv("SMTP_PASSWORD");
  const from = process.env.MAIL_FROM_ADDRESS?.trim() || user;
  const fromName = process.env.MAIL_FROM_NAME?.trim() || "IdeBisnisPro";

  if (!Number.isInteger(port) || port !== 465 || process.env.SMTP_SECURE === "false") {
    throw new Error("SMTP saat ini dikonfigurasi untuk SSL/TLS implicit pada port 465.");
  }

  const socket = tls.connect({ host, port, servername: host, rejectUnauthorized: true });
  socket.setEncoding("utf8");
  socket.setTimeout(15000, () => socket.destroy(new Error("Koneksi SMTP timeout.")));

  let buffer = "";
  let waiter: ((value: string) => void) | null = null;
  let waiterReject: ((error: Error) => void) | null = null;

  const responsePromise = () => new Promise<string>((resolve, reject) => {
    waiter = resolve;
    waiterReject = reject;
    const match = buffer.match(/(?:^|\r?\n)(\d{3} [^\r\n]*(?:\r?\n|$))/);
    if (match) {
      const lines = buffer.split(/\r?\n/);
      const end = lines.findIndex(line => /^\d{3} /.test(line));
      if (end >= 0) {
        const response = lines.slice(0, end + 1).join("\n");
        buffer = lines.slice(end + 1).join("\n");
        waiter = null;
        waiterReject = null;
        resolve(response);
      }
    }
  });

  socket.on("data", (chunk: string) => {
    buffer += chunk;
    if (!waiter) return;
    const lines = buffer.split(/\r?\n/);
    const end = lines.findIndex(line => /^\d{3} /.test(line));
    if (end >= 0) {
      const response = lines.slice(0, end + 1).join("\n");
      buffer = lines.slice(end + 1).join("\n");
      const resolve = waiter;
      waiter = null;
      waiterReject = null;
      resolve(response);
    }
  });
  socket.on("error", error => waiterReject?.(error));

  const read = async (expected: number[]) => {
    const response = await responsePromise();
    const code = Number(response.slice(0, 3));
    if (!expected.includes(code)) throw new Error(`SMTP ${code}: ${response}`);
  };
  const command = async (line: string, expected: number[]) => {
    socket.write(`${line}\r\n`);
    await read(expected);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("error", reject);
    });
    await read([220]);
    await command(`EHLO ${host}`, [250]);
    await command("AUTH LOGIN", [334]);
    await command(Buffer.from(user).toString("base64"), [334]);
    await command(Buffer.from(password).toString("base64"), [235]);
    await command(`MAIL FROM:<${from}>`, [250]);
    await command(`RCPT TO:<${to}>`, [250, 251]);
    await command("DATA", [354]);

    //const boundary = `ibp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const message = [
      `From: ${encodeHeader(fromName)} <${from}>`,
      `To: <${to}>`,
      `Subject: ${encodeHeader(subject)}`,
      "MIME-Version: 1.0",
      `Content-Type: text/html; charset=UTF-8`,
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(html, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trim(),
    ].join("\r\n").replace(/\r?\n\./g, "\r\n..");
    socket.write(`${message}\r\n.\r\n`);
    await read([250]);
    await command("QUIT", [221]);
  } finally {
    socket.end();
  }
}

export async function sendVerificationOtp(email: string, code: string) {
  const brand = process.env.MAIL_FROM_NAME?.trim() || "IdeBisnisPro";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#172033;padding:32px 12px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px"><h2 style="margin:0 0 12px;color:#2563eb">Verifikasi Email ${brand}</h2><p>Gunakan kode berikut untuk menyelesaikan pendaftaran akun Anda:</p><div style="font-size:32px;letter-spacing:8px;font-weight:800;text-align:center;padding:18px;background:#eff6ff;border-radius:12px;color:#1d4ed8">${code}</div><p>Kode berlaku selama <b>10 menit</b> dan maksimal 5 kali percobaan.</p><p style="font-size:13px;color:#64748b">Jika Anda tidak merasa melakukan pendaftaran, abaikan email ini. Jangan bagikan kode ini kepada siapa pun.</p></div></body></html>`;
  await sendSmtpMail(email, `Kode OTP Pendaftaran ${brand}`, html);
}


export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string
) {
  const brand = process.env.MAIL_FROM_NAME?.trim() || "IdeBisnisPro";

  const html = `<!doctype html>
<html>
<body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#172033;padding:32px 12px">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px">
    <h2 style="margin:0 0 16px;color:#2563eb">
      Reset Password ${brand}
    </h2>

    <p>
      Kami menerima permintaan untuk mengatur ulang password
      akun IdeBisnisPro Anda.
    </p>

    <p style="margin:28px 0;text-align:center">
      <a href="${resetUrl}"
        style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:14px 28px;border-radius:10px;font-weight:bold">
        Buat Password Baru
      </a>
    </p>

    <p>
      Tautan ini hanya berlaku selama <b>30 menit</b>
      dan hanya dapat digunakan satu kali.
    </p>

    <p style="font-size:13px;color:#64748b">
      Jika Anda tidak meminta reset password, abaikan email ini.
      Password Anda tidak akan berubah.
    </p>
  </div>
</body>
</html>`;

  await sendSmtpMail(
    email,
    `Instruksi Reset Password ${brand}`,
    html
  );
}
