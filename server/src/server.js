require('dotenv').config();
const express = require('express');
const authRoutes = require('./routes/authRoutes');
const requireAuth = require('./middlewares/requireAuth');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const templateRoutes = require('./routes/templateRoutes');
const journalRoutes = require('./routes/journalRoutes');
const { periodFor } = require('./utils/periods');
const { badRequest } = require('./utils/helpers');
const statsRoutes = require('./routes/statsRoutes');
const backupRoutes = require('./routes/backupRoutes');
const { ensureDailyBackup } = require('./utils/backup');
const path = require('path');
const syncRoutes = require('./routes/syncRoutes');
const todoRoutes = require('./routes/todoRoutes');
const studyRoutes = require('./routes/studyRoutes');
const notesRoutes = require('./routes/notesRoutes');
const routineRoutes = require('./routes/routineRoutes');
const settingsRoutes = require('./routes/settingsRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 'loopback');
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'LifeLog' });
});

app.use('/api/auth', authRoutes);
app.use('/api', requireAuth);

app.use('/api/templates', templateRoutes);

app.use('/api/journals', journalRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/backups', backupRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/todos', todoRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/routine', routineRoutes);
app.use('/api/settings', settingsRoutes);
app.get('/api/periods/:type/:date', (req, res, next) => {
  try {
    if (!['daily', 'weekly', 'monthly', 'yearly'].includes(req.params.type)) {
      throw badRequest('Jenis harus daily, weekly, monthly, atau yearly');
    }
    res.json(periodFor(req.params.type, req.params.date));
  } catch (err) {
    next(err);
  }
});

const clientDist = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, '127.0.0.1', () => {
  console.log(`LifeLog jalan di http://localhost:${PORT}`);
  ensureDailyBackup()
    .then((name) => name && console.log(`Backup otomatis: ${name}`))
    .catch((err) => console.error('Backup otomatis gagal:', err.message));
});