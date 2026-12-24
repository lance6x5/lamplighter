/** Random numbers for one roof. Each roof has its own stream, so lamp history never shifts the sequence. */
export function rngFor(seed, index) {
  let a = (Math.imul(seed ^ 0x9e3779b9, 2654435761) + Math.imul(index + 1, 1597334677)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
