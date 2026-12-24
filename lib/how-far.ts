/** How far the guess was from the answer, or from the nearer end if the answer is a range. */
export function howFar(guess: number, low: number, high: number) {
  const nearest = guess < low ? low : guess > high ? high : guess;
  const off = nearest === guess ? 0 : (100 * Math.abs(guess - nearest)) / nearest;
  if (off < 0.05) return low === high ? "Spot on" : "In the range";
  if (guess > high && off >= 900) return `${Math.round(guess / high).toLocaleString("en-US")} times too high`;
  return `${off < 1 ? "Under 1" : Math.round(off)}% ${guess > high ? "too high" : "too low"}`;
}
