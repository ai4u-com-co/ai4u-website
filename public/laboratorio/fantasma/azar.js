// El azar de Python (random.Random, el «Mersenne Twister» MT19937), número por número: con la misma semilla
// sale la misma serie que en comportamiento.py. Así prueba.py puede comparar los dos cuadro a cuadro.
// Solo lo que usa el fantasma: random(), uniform() y choice().
export class Azar {
  constructor(semilla) {
    this.mt = new Uint32Array(624);
    this.i = 625;
    if (semilla === undefined || semilla === null) {        // como Python sin semilla: del azar del sistema
      const k = new Uint32Array(4);
      (globalThis.crypto?.getRandomValues ? crypto.getRandomValues(k) : k.forEach((_, i) => { k[i] = Math.random() * 2 ** 32; }));
      this.porLlave([...k]);
    } else {
      // random.seed(n) con un entero: su valor absoluto partido en palabras de 32 bits, de la menos significativa a la más
      let n = BigInt(Math.abs(Math.trunc(semilla)));
      const llave = [];
      do { llave.push(Number(n & 0xffffffffn)); n >>= 32n; } while (n > 0n);
      this.porLlave(llave);
    }
  }

  iniciar(s) {
    const mt = this.mt;
    mt[0] = s >>> 0;
    for (let i = 1; i < 624; i++) mt[i] = (Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i) >>> 0;
    this.i = 624;
  }

  porLlave(llave) {
    const mt = this.mt;
    this.iniciar(19650218);
    let i = 1, j = 0;
    for (let k = Math.max(624, llave.length); k; k--) {
      mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + llave[j] + j) >>> 0;
      i++; j++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
      if (j >= llave.length) j = 0;
    }
    for (let k = 623; k; k--) {
      mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i) >>> 0;
      i++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
    }
    mt[0] = 0x80000000;
  }

  entero() {                                                 // 32 bits
    const mt = this.mt;
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.i = 0;
    }
    let y = mt[this.i++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  }

  random() {                                                 // de 0 a 1, con 53 bits, como Python
    const a = this.entero() >>> 5, b = this.entero() >>> 6;
    return (a * 67108864 + b) / 9007199254740992;
  }

  uniform(a, b) { return a + (b - a) * this.random(); }

  // choice: _randbelow con getrandbits, rechazando lo que se pasa (igual que Python)
  choice(lista) {
    const n = lista.length, k = 32 - Math.clz32(n);
    let r = this.entero() >>> (32 - k);
    while (r >= n) r = this.entero() >>> (32 - k);
    return lista[r];
  }
}
