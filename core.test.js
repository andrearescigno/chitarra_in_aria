// Esegui con: node --test
const test = require('node:test');
const assert = require('node:assert');
const { NOTES, noteFor, crossing, matchHands, pluckSamples, barkSamples } = require('./core.js');

test('24 note da C2 a G6, corda più lunga = nota più grave', () => {
  assert.equal(NOTES.length, 24);
  assert.equal(noteFor(1).name, 'C2');
  assert.equal(noteFor(0).name, 'G6');
  // valori letti dal reel: lunghezza (frazione della larghezza) -> nota (BAU sta al posto di G3)
  for (const [len, name] of [[0.56, 'BAU'], [0.53, 'A♭3'], [0.43, 'G4'], [0.4, 'A♭4'], [0.2, 'D6']])
    assert.equal(noteFor(len).name, name);
  assert.ok(Math.abs(NOTES.find(n => n.name === 'C4').freq - 261.63) < 0.01);
});

test('il dito suona solo se attraversa la corda', () => {
  const a = { x: 0, y: 10 }, b = { x: 100, y: 10 };
  assert.equal(crossing({ x: 25, y: 0 }, { x: 25, y: 20 }, a, b), 0.25);
  assert.equal(crossing({ x: 25, y: 0 }, { x: 25, y: 9 }, a, b), null); // si ferma prima
  assert.equal(crossing({ x: 150, y: 0 }, { x: 150, y: 20 }, a, b), null); // passa di lato
  assert.equal(crossing({ x: 0, y: 0 }, { x: 50, y: 0 }, a, b), null); // parallelo
  // fermarsi esattamente sulla corda e poi proseguire conta una volta sola
  assert.equal(crossing({ x: 25, y: 0 }, { x: 25, y: 10 }, a, b), 0.25);
  assert.equal(crossing({ x: 25, y: 10 }, { x: 25, y: 20 }, a, b), null);
});

test('le mani restano le stesse anche se MediaPipe le restituisce in ordine inverso', () => {
  const left = { x: 100, y: 0 }, right = { x: 500, y: 0 };
  assert.deepEqual(matchHands([left, right], [{ x: 490, y: 0 }, { x: 120, y: 0 }], 200), [1, 0]);
  assert.deepEqual(matchHands([left], [{ x: 900, y: 0 }, { x: 110, y: 0 }], 200), [-1, 0]);
});

test('Karplus-Strong: intonato, senza clipping, si spegne', () => {
  const sr = 48000;
  for (const name of ['C2', 'A♭4', 'G6']) {
    const { freq } = NOTES.find(n => n.name === name);
    const y = pluckSamples(freq, sr, 0.8);
    assert.ok(y.every(v => Math.abs(v) <= 1), name);

    // picco dello spettro attorno alla nota, a passi di 1 centesimo di semitono
    const energy = cents => {
      const w = 2 * Math.PI * freq * 2 ** (cents / 1200) / sr;
      let re = 0, im = 0;
      for (let i = 0; i < sr; i++) { re += y[i] * Math.cos(w * i); im += y[i] * Math.sin(w * i); }
      return re * re + im * im;
    };
    let best = -40;
    for (let c = -40; c <= 40; c++) if (energy(c) > energy(best)) best = c;
    assert.ok(Math.abs(best) <= 5, `${name} stonata di ${best} cent`);

    const rms = part => Math.sqrt(part.reduce((s, v) => s + v * v, 0) / part.length);
    assert.ok(rms(y.slice(-4800)) < 0.02 * rms(y.slice(0, 4800)), `${name} non si spegne`);
  }
});

test('il bau è breve, senza clipping né "clic", con il tono che sale', () => {
  const sr = 48000, y = barkSamples(sr);
  assert.equal(y.length, 0.19 * sr);
  assert.ok(y.every(v => Math.abs(v) <= 1));
  assert.ok(Math.abs(y[0]) < 0.01 && Math.abs(y.at(-1)) < 0.01);

  // tono in un punto dell'abbaio: il ritardo con cui l'onda somiglia di più a se stessa
  const pitchAt = t => {
    const from = Math.round(t * y.length) - 600;
    let best = 0, lag = 0;
    for (let l = 60; l <= 120; l++) { // da 400 a 800 Hz: più in basso troverebbe l'ottava sotto
      let same = 0, a = 0, b = 0;
      for (let i = from; i < from + 1000; i++) { same += y[i] * y[i + l]; a += y[i] ** 2; b += y[i + l] ** 2; }
      if (same / Math.sqrt(a * b) > best) { best = same / Math.sqrt(a * b); lag = l; }
    }
    return sr / lag;
  };
  assert.ok(pitchAt(0.1) < 600, 'parte più grave');
  assert.ok(Math.abs(pitchAt(0.5) - 680) < 60, 'arriva a circa 680 Hz');
});
