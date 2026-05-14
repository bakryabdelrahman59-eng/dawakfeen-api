// server.js (Express + MongoDB example)
const express = require('express');
const bodyParser = require('body-parser');
const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URI = process.env.MONGO_URI;
const DB_NAME = process.env.DB_NAME || 'cards_db';
const COLLECTION = 'cards';
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'replace_with_a_strong_secret';

async function main(){
  const app = express();
  app.use(bodyParser.json({ limit: '10mb' })); // قد تحتاج لضبط الحجم حسب الصور المضمنة

  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db(DB_NAME);
  const cards = db.collection(COLLECTION);

  // Webhook endpoint
  app.post('/api/cards', async (req, res) => {
    try {
      // مصادقة بسيطة بواسطة header
      const key = req.header('x-webhook-key');
      if (!key || key !== WEBHOOK_SECRET) return res.status(401).json({ error: 'Unauthorized' });

      const payload = req.body;
      // التحقق الأساسي
      if (!payload || !payload.html || !payload.username) return res.status(400).json({ error: 'Invalid payload' });

      // تخزين
      const doc = {
        username: payload.username,
        pharmacyName: payload.pharmacyName || '',
        html: payload.html,
        metadata: payload.metadata || {},
        source: payload.source || '',
        row: payload.row || null,
        createdAt: new Date()
      };
      const result = await cards.insertOne(doc);
      return res.json({ ok: true, id: result.insertedId.toString() });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'server_error', detail: String(err) });
    }
  });

  // API لاسترجاع آخر بطاقة لمستخدم
  app.get('/api/cards/:username', async (req,res) => {
    try {
      const username = req.params.username;
      const doc = await cards.find({ username: username }).sort({ createdAt: -1 }).limit(1).toArray();
      if (!doc || doc.length === 0) return res.status(404).json({ error: 'not_found' });
      return res.json({ ok: true, card: doc[0] });
    } catch(e) {
      console.error(e);
      res.status(500).json({ error: 'server_error' });
    }
  });

  app.listen(PORT, () => console.log("Server started on", PORT));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
