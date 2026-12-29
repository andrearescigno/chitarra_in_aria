// Logica pura (note, geometria, suono): niente webcam né DOM, così si prova con `node --test`.

// 24 note da una scala di 5: C D E♭ G A♭, da C2 a G6. Ogni nota ha la sua tinta.
const SCALE = [['C', 0, 310], ['D', 2, 90], ['E♭', 3, 175], ['G', 7, 48], ['A♭', 8, 262]];
const NOTES = Array.from({ length: 24 }, (_, i) => {
  const [letter, semitone, hue] = SCALE[i % 5];
  const octave = 2 + Math.floor(i / 5);
  const midi = 12 * (octave + 1) + semitone;
  return { name: letter + octave, freq: 440 * 2 ** ((midi - 69) / 12), hue };
});

// Lunghezze come frazione della larghezza del video, misurate sui fotogrammi del reel.
const LONGEST = 0.78, SHORTEST = 0.145;

function noteFor(length) {
  const i = Math.round((LONGEST - length) / (LONGEST - SHORTEST) * (NOTES.length - 1));
  return NOTES[Math.max(0, Math.min(NOTES.length - 1, i))];
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// Il dito va da p a q, la corda da a a b. Restituisce dove la tocca (0 = a, 1 = b) o null.
function crossing(p, q, a, b) {
  const rx = q.x - p.x, ry = q.y - p.y, sx = b.x - a.x, sy = b.y - a.y;
  const d = rx * sy - ry * sx;
  if (!d) return null;
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / d;
  const u = ((a.x - p.x) * ry - (a.y - p.y) * rx) / d;
  return t > 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
}

// MediaPipe non garantisce l'ordine delle mani: abbina ogni polso nuovo al più vicino di prima.
// Restituisce, per ogni mano nuova, l'indice di quella vecchia (-1 = mano mai vista).
function matchHands(before, now, maxDist) {
  const result = now.map(() => -1);
  now.flatMap((n, i) => before.map((b, j) => ({ i, j, d: dist(n, b) })))
    .filter(pair => pair.d < maxDist)
    .sort((x, y) => x.d - y.d)
    .forEach(({ i, j }) => { if (result[i] === -1 && !result.includes(j)) result[i] = j; });
  return result;
}

// Karplus-Strong (1983): un soffio di rumore lungo un periodo, riletto in loop facendo ogni volta
// la media di due campioni vicini. Le frequenze alte muoiono prima, come in una corda vera.
function pluckSamples(freq, sampleRate, brightness, seconds = 3) {
  const y = new Float32Array(Math.round(sampleRate * seconds));
  // Il periodo quasi mai è un numero intero di campioni: un filtro passa-tutto aggiunge
  // la frazione mancante, altrimenti le note acute sarebbero stonate.
  const period = sampleRate / freq - 0.5; // la media ritarda già di mezzo campione
  const n = Math.floor(period - 0.1);
  const c = (1 - (period - n)) / (1 + (period - n));
  const decay = 0.001 ** (1 / (freq * seconds)); // -60 dB alla fine del buffer

  let low = 0, mean = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    low += brightness * (Math.random() * 2 - 1 - low); // pizzico piano = rumore più scuro
    y[i] = low;
    mean += low / n;
  }
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i] -= mean));
  for (let i = 0; i < n; i++) y[i] /= peak * 1.01;

  let prevIn = 0, prevOut = 0;
  for (let i = n; i < y.length; i++) {
    const avg = (y[i - n] + (i > n ? y[i - n - 1] : 0)) / 2;
    prevOut = c * (avg - prevOut) + prevIn;
    prevIn = avg;
    y[i] = decay * prevOut;
  }
  return y;
}

if (typeof module !== 'undefined') module.exports = { NOTES, noteFor, crossing, matchHands, pluckSamples };
