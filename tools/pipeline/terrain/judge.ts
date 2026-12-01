/** The pass rule from data/checkpoints.json. Errors are compared unrounded. */
export function judge(errors: (number | null)[], limit: number, medianLimit: number) {
  const within = errors.map((e) => e !== null && Math.abs(e) <= limit);
  const complete = errors.every((e): e is number => e !== null);
  const sorted = complete ? [...(errors as number[])].sort((a, b) => a - b) : [];
  const middle = Math.floor(sorted.length / 2);
  const median = !sorted.length ? null : sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  const pass = complete && errors.length > 0 && within.every(Boolean) && median !== null && Math.abs(median) <= medianLimit;
  return { errors, within, median, pass };
}
