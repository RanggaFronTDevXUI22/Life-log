const { BACKUP_DIR, listFiles, makeBackup, restoreBackup } = require('../utils/backup');

async function list(req, res, next) {
  try {
    res.json({ dir: BACKUP_DIR, files: listFiles() });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const name = await makeBackup();
    res.status(201).json({ name });
  } catch (err) {
    next(err);
  }
}

async function restore(req, res, next) {
  try {
    const result = await restoreBackup(req.body?.name);
    res.json({ message: 'Restore berhasil', ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, restore };