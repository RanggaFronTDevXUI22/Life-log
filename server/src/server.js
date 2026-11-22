require('dotenv').config();
const express = require('express');
const authRoutes = require('./routes/authRoutes');
const requireAuth = require('./middlewares/requireAuth');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 'loopback');
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'LifeLog' });
});

app.use('/api/auth', authRoutes);
app.use('/api', requireAuth);

// route data ditambahkan di task berikutnya, di bawah garis ini

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, '127.0.0.1', () => {
  console.log(`LifeLog jalan di http://localhost:${PORT}`);
});