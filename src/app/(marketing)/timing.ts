export const ease = (p: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
export function sample(p: number, keys: number[][]) {
  const i = keys.findIndex((k) => k[0] >= p);
  if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1].slice(1);
  const a = keys[i - 1],
    b = keys[i],
    t = ease(p, a[0], b[0]);
  return a.slice(1).map((v, j) => lerp(v, b[j + 1], t));
}
