// index.js — бот для @ImashaQuestBot
const express = require("express");
const multer = require("multer");
const { Telegraf, Markup } = require("telegraf");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const BOT_TOKEN = process.env.BOT_TOKEN;
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL; // напр. https://имя-проекта.onrender.com
if (!BOT_TOKEN || !PUBLIC_BASE_URL) {
  console.error("Укажи BOT_TOKEN и PUBLIC_BASE_URL в .env");
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);
const app = express();
app.use(express.json());

// простое хранилище в JSON (можно заменить на Redis/Mongo)
const DB_FILE = path.join(__dirname, "storage.json");
let db = fs.existsSync(DB_FILE)
  ? JSON.parse(fs.readFileSync(DB_FILE, "utf8"))
  : { links: {}, submissions: {} };
const saveDB = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

const upload = multer({ dest: path.join(__dirname, "uploads") });

// 📌 Привязка родителя через /start <session_id>
bot.start((ctx) => {
  const sid = ctx.startPayload;
  if (!sid) return ctx.reply("Открой квест и перейди по QR-ссылке.");
  db.links[sid] = { chat_id: ctx.chat.id, parent_name: ctx.chat.first_name || "Родитель" };
  saveDB();
  ctx.reply("Готово! Этот Telegram будет получать фото из квеста.");
});

// 📌 Кнопки “Принять / Переделать”
bot.on("callback_query", async (ctx) => {
  const [action, subId] = (ctx.callbackQuery.data || "").split(":");
  const sub = db.submissions[subId];
  if (!sub) return ctx.answerCbQuery("Не найдено");
  if (action === "approve") sub.status = "approved";
  if (action === "redo") sub.status = "rejected";
  sub.reviewed_at = new Date().toISOString();
  saveDB();
  ctx.answerCbQuery("Готово");
});

// 📌 Эндпоинты для фронта
app.get("/api/check-parent-link/:sid", (req, res) => {
  const link = db.links[req.params.sid];
  res.json({ linked: !!link, parent_name: link?.parent_name });
});

app.post("/api/upload-photo", upload.single("photo"), async (req, res) => {
  const { session_id, task_name } = req.body;
  const link = db.links[session_id];
  if (!link) return res.status(404).json({ error: "Parent not linked" });
  const subId = "sub_" + Date.now();
  db.submissions[subId] = { status: "pending" };
  saveDB();
  await bot.telegram.sendPhoto(
    link.chat_id,
    { source: req.file.path },
    {
      caption: `Задание: ${task_name || "Фото"}`,
      ...Markup.inlineKeyboard([
        [Markup.button.callback("✅ Принять", "approve:" + subId)],
        [Markup.button.callback("↩️ Переделать", "redo:" + subId)],
      ]),
    }
  );
  res.json({ success: true, submission_id: subId });
});

app.get("/api/photo-status/:id", (req, res) => {
  res.json(db.submissions[req.params.id] || { status: "notfound" });
});

// 📌 Вебхук
app.post("/telegram/webhook", (req, res) => bot.handleUpdate(req.body, res));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Server started on", PORT);
  console.log("Webhook URL:", PUBLIC_BASE_URL + "/telegram/webhook");
});
