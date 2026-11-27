/**
 * A heading that rises word by word out of masks on load (the landing hero's entrance).
 * Each word starts a little after the previous one, at most 240ms between the first and the last.
 * The text stays real text, so it reads (and copies) normally.
 */
export function RiseText({ text }: { text: string }) {
  const words = text.split(' ')
  const step = words.length > 1 ? Math.min(40, 240 / (words.length - 1)) : 0
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="enter-mask">
            <span className="enter-line" style={{ ['--d' as string]: `${Math.round(i * step)}ms` }}>
              {w}
            </span>
          </span>
          {i < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </>
  )
}
