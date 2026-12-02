/** SHA-256 y HMAC síncronos. Solo los usa el backend demo dentro del navegador (WebCrypto es asíncrono). */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotar = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(datos: Uint8Array): Uint8Array {
  const bloques = Math.ceil((datos.length + 9) / 64);
  const buf = new Uint8Array(bloques * 64);
  buf.set(datos);
  buf[datos.length] = 0x80;
  const vista = new DataView(buf.buffer);
  vista.setUint32(buf.length - 8, Math.floor(datos.length / 0x20000000));
  vista.setUint32(buf.length - 4, (datos.length << 3) >>> 0);
  const H = Uint32Array.of(0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19);
  const w = new Uint32Array(64);
  for (let i = 0; i < buf.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = vista.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const x = w[t - 15]!, y = w[t - 2]!;
      w[t] = w[t - 16]! + (rotar(x, 7) ^ rotar(x, 18) ^ (x >>> 3)) + w[t - 7]! + (rotar(y, 17) ^ rotar(y, 19) ^ (y >>> 10));
    }
    let a = H[0]!, b = H[1]!, c = H[2]!, d = H[3]!, e = H[4]!, f = H[5]!, g = H[6]!, h = H[7]!;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rotar(e, 6) ^ rotar(e, 11) ^ rotar(e, 25)) + ((e & f) ^ (~e & g)) + K[t]! + w[t]!) >>> 0;
      const t2 = ((rotar(a, 2) ^ rotar(a, 13) ^ rotar(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, j) => { H[j] = H[j]! + v; });
  }
  const salida = new Uint8Array(32);
  const sv = new DataView(salida.buffer);
  H.forEach((v, j) => sv.setUint32(j * 4, v));
  return salida;
}

export function hmacSha256(clave: Uint8Array, datos: Uint8Array): Uint8Array {
  const k = new Uint8Array(64);
  k.set(clave.length > 64 ? sha256(clave) : clave);
  const interior = new Uint8Array(64 + datos.length);
  interior.set(k.map((x) => x ^ 0x36));
  interior.set(datos, 64);
  const exterior = new Uint8Array(96);
  exterior.set(k.map((x) => x ^ 0x5c));
  exterior.set(sha256(interior), 64);
  return sha256(exterior);
}
