// Serve questa cartella e, quando è pronto, apre l'app in Edge.
// Per aprirla tu in un altro browser: npm start -- --no-open
const http = require('node:http');
const { exec } = require('node:child_process');
const sirv = require('sirv');

const url = 'http://localhost:8000'; // i browser concedono la webcam solo a localhost o a siti https
http.createServer(sirv(__dirname, { dev: true })).listen(8000, '127.0.0.1', () => {
  console.log(`Chitarra in aria accesa su ${url} (Ctrl+C per spegnerla)`);
  // Il profilo separato serve perché Edge usi la scheda grafica veloce anche se è già aperto.
  if (!process.argv.includes('--no-open'))
    exec(`start "" msedge --force_high_performance_gpu --user-data-dir="%LOCALAPPDATA%\\chitarra-in-aria" --no-first-run --app=${url}`);
});
