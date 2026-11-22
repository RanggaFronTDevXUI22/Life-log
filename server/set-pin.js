const readline = require('readline');
const { savePin } = require('./src/utils/auth');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

(async () => {
  const pin = (await ask('PIN/kata sandi baru (min 6 karakter): ')).trim();
  if (pin.length < 6) {
    console.log('Terlalu pendek.');
    return rl.close();
  }
  const again = (await ask('Ulangi: ')).trim();
  if (pin !== again) {
    console.log('Tidak sama.');
    return rl.close();
  }
  savePin(pin);
  console.log('Tersimpan. Semua sesi lama otomatis keluar.');
  rl.close();
})();