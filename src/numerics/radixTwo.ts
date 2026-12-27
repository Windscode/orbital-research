/** Forward radix-two plan shared by scalar diffraction and instrument response.
 * transform expects values already placed at order[i]. No scaling on output.
 * For inverse transforms use conjugation and divide by N explicitly.
 */
export function radixTwo(N: number) {
  if (!Number.isInteger(N) || N < 2 || N > 65536 || N & (N - 1))
    throw new RangeError(
      'FFT length must be a power of two between 2 and 65536',
    )
  const order = new Uint16Array(N)
  const cosine = new Float64Array(N / 2),
    sine = new Float64Array(N / 2)
  for (let i = 0; i < N; i++) {
    order[i] = (order[i >> 1] >> 1) | ((i & 1) * (N / 2))
    if (i < N / 2) {
      cosine[i] = Math.cos((-2 * Math.PI * i) / N)
      sine[i] = Math.sin((-2 * Math.PI * i) / N)
    }
  }
  /** Negative-sign radix-2 DFT in place on pre-bit-reversed one-dimensional input. */
  function transform(re: Float64Array, im: Float64Array) {
    for (let step = 1; step < N; step *= 2) {
      const stride = N / (2 * step)
      for (let base = 0; base < N; base += 2 * step)
        for (let j = 0; j < step; j++) {
          const a = base + j,
            b = a + step,
            t = j * stride
          const x = cosine[t] * re[b] - sine[t] * im[b],
            y = cosine[t] * im[b] + sine[t] * re[b]
          re[b] = re[a] - x
          im[b] = im[a] - y
          re[a] += x
          im[a] += y
        }
    }
  }
  return { order, transform }
}
