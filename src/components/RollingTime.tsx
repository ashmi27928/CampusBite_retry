/** A clock time whose digits roll when it changes. */
export function RollingTime({ time }: { time: string }) {
  return (
    <span className="clock">
      <span className="sr-only">{time}</span>
      <span aria-hidden className="inline-flex">
        {[...time].map((char, i) => /\d/.test(char) ? (
          // Keyed from the right, so the minutes stay put when the hour gains a digit
          <span key={i - time.length} className="h-[1em] overflow-hidden">
            <span className="digits block" style={{ transform: `translateY(-${char}em)` }}>
              {Array.from({ length: 10 }, (_, d) => <span key={d} className="block h-[1em]">{d}</span>)}
            </span>
          </span>
        ) : <span key={i - time.length}>{char}</span>)}
      </span>
    </span>
  )
}
