const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const prisma = require('./prisma');
const { badRequest } = require('./helpers');

const SERVER_DIR = path.join(__dirname, '../..');
const BACKUP_DIR = process.env.LIFELOG_BACKUP_DIR || path.join(os.homedir(), 'LifeLog-Backup');
const NAME_RE = /^lifelog_\d{4}-\d{2}-\d{2}_\d{6}\.db$/;
const KEEP = 30;

let busy = false;

// Lokasi file database, dibaca dari DATABASE_URL (relatif terhadap folder prisma)
function dbPath() {
  const url = (process.env.DATABASE_URL || 'file:./lifelog.db').replace(/^"|"$/g, '');
  const p = url.replace(/^file:/, '');
  return path.isAbsolute(p) ? p : path.resolve(SERVER_DIR, 'prisma', p);
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function listFiles() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((n) => NAME_RE.test(n))
    .map((name) => {
      const st = fs.statSync(path.join(BACKUP_DIR, name));
      return { name, size: st.size, createdAt: st.mtime };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

async function makeBackup(rotate = true) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = `lifelog_${stamp()}.db`;
  const target = path.join(BACKUP_DIR, name).replace(/'/g, "''");
  await prisma.$executeRawUnsafe(`VACUUM INTO '${target}'`);
  if (rotate) {
    listFiles()
      .slice(KEEP)
      .forEach((f) => fs.rmSync(path.join(BACKUP_DIR, f.name), { force: true }));
  }
  return name;
}

// Dipanggil saat server menyala: buat backup hanya bila hari ini belum ada
async function ensureDailyBackup() {
  const today = stamp().slice(0, 10);
  if (listFiles().some((f) => f.name.startsWith(`lifelog_${today}_`))) return null;
  return makeBackup();
}

// Menyusulkan schema database hasil restore ke versi kode saat ini
function migrateDeploy() {
  return new Promise((resolve, reject) => {
    const bin = path.join(SERVER_DIR, 'node_modules/.bin/prisma');
    execFile(
      bin,
      ['migrate', 'deploy'],
      { cwd: SERVER_DIR, env: process.env, timeout: 60000 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        resolve(stdout);
      }
    );
  });
}

async function restoreBackup(name) {
  if (typeof name !== 'string' || !NAME_RE.test(name)) {
    throw badRequest('Nama file backup tidak valid');
  }
  const source = path.join(BACKUP_DIR, name);
  if (!fs.existsSync(source)) throw badRequest('File backup tidak ditemukan');

  const fd = fs.openSync(source, 'r');
  const head = Buffer.alloc(15);
  fs.readSync(fd, head, 0, 15, 0);
  fs.closeSync(fd);
  if (head.toString('utf8') !== 'SQLite format 3') {
    throw badRequest('File bukan database SQLite yang valid');
  }

  if (busy) throw badRequest('Proses pemulihan sedang berjalan');
  busy = true;
  try {
    const safetyBackup = await makeBackup(false);

    await prisma.$disconnect();
    const target = dbPath();
    fs.copyFileSync(source, target);
    for (const ext of ['-wal', '-shm', '-journal']) {
      fs.rmSync(target + ext, { force: true });
    }

    let migrated = true;
    let warning = null;
    try {
      await migrateDeploy();
    } catch (e) {
      migrated = false;
      warning =
        'Data dipulihkan, tetapi pembaruan schema gagal. Jalankan "npx prisma migrate deploy" di folder server.';
      console.error('migrate deploy gagal:', e.message);
    }

    return { safetyBackup, migrated, warning };
  } finally {
    busy = false;
  }
}

module.exports = { BACKUP_DIR, listFiles, makeBackup, ensureDailyBackup, restoreBackup };