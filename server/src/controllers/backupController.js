const { BACKUP_DIR, listFiles, makeBackup, restoreBackup } = require('../utils/backup');

function handleBackupError(res, err, fallbackMessage, actionLabel) {
  console.error(`[Backup] ${actionLabel}:`, err);
  const status = err.status || 500;
  const message = status === 500 ? fallbackMessage : err.message;
  res.status(status).json({ error: message });
}

async function list(req, res) {
  try {
    res.json({ dir: BACKUP_DIR, files: listFiles() });
  } catch (err) {
    handleBackupError(res, err, 'Gagal membaca daftar backup. Periksa log server.', 'list');
  }
}

async function create(req, res) {
  try {
    const name = await makeBackup();
    res.status(201).json({ name });
  } catch (err) {
    handleBackupError(
      res,
      err,
      'Gagal membuat backup database. Periksa izin folder backup atau log server.',
      'create'
    );
  }
}

async function restore(req, res) {
  try {
    const result = await restoreBackup(req.body?.name);
    res.json({ message: 'Restore berhasil', ...result });
  } catch (err) {
    handleBackupError(
      res,
      err,
      'Gagal memulihkan database dari backup. Periksa log server.',
      'restore'
    );
  }
}

module.exports = { list, create, restore };