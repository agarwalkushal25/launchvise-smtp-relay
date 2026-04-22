import express from "express";
import nodemailer from "nodemailer";

const app = express();
app.use(express.json({ limit: "5mb" }));

const AUTH_TOKEN = process.env.RELAY_AUTH_TOKEN;
if (!AUTH_TOKEN) {
  console.error("FATAL: RELAY_AUTH_TOKEN env var is required");
  process.exit(1);
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token !== AUTH_TOKEN) return res.status(401).json({ error: "unauthorized" });
  next();
}

function buildTransport(smtp) {
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: !!smtp.secure,
    auth: { user: smtp.username, pass: smtp.password },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

app.get("/", (_req, res) => res.json({ ok: true, service: "launchvise-smtp-relay" }));

app.post("/verify", auth, async (req, res) => {
  try {
    const t = buildTransport(req.body.smtp);
    await t.verify();
    t.close();
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e?.message || "verify failed" });
  }
});

app.post("/send", auth, async (req, res) => {
  const { smtp, message } = req.body;
  const t = buildTransport(smtp);
  try {
    const info = await t.sendMail(message);
    res.json({ ok: true, messageId: info.messageId || null });
  } catch (e) {
    res.status(400).json({ error: e?.message || "send failed" });
  } finally {
    t.close();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`relay listening on ${PORT}`));
