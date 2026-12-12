export function isBlankImageData(data: Uint8ClampedArray): boolean {
  let min = 255;
  let max = 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (luma < min) min = luma;
    if (luma > max) max = luma;
    sum += luma;
    count += 1;
  }
  if (count === 0) return true;
  const mean = sum / count;
  let variance = 0;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    variance += (luma - mean) ** 2;
  }
  const stddev = Math.sqrt(variance / count);
  return max - min < 10 || stddev < 2.5;
}
