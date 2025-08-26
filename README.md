# Imasha Quest Bot (@ImashaQuestBot)

## Deploy to Render

1. Fork or upload this repo to GitHub.
2. Create new Web Service on Render, connect your repo.
3. Set environment variables:
   - `BOT_TOKEN` (из BotFather)
   - `PUBLIC_BASE_URL` (адрес Render, напр. https://имя.onrender.com)
4. Build Command: `npm install`
5. Start Command: `node index.js`
6. After deploy, set webhook:

```bash
source .env
curl -X POST "https://api.telegram.org/bot$BOT_TOKEN/setWebhook" -d "url=$PUBLIC_BASE_URL/telegram/webhook"
```

Бот будет принимать фото и отправлять родителю с кнопками ✅/↩️.
