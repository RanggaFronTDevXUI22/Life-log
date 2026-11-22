require('dotenv').config();
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'LifeLog' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`LifeLog jalan di http://localhost:${PORT}`);
});