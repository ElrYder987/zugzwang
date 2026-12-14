// Großer Hinweis, wer am Zug ist (wie die Kopfzeile bei chess.com-Puzzles).
export function ToMove({ color, task, state, title }: { color: 'white' | 'black'; task?: string; state?: 'good' | 'bad' | null; /** ersetzt „Richtig!“/„Nicht ganz“ */ title?: string }) {
  const base = import.meta.env.BASE_URL
  return (
    <div className={`tomove tomove--${color} ${state ? `tomove--${state}` : ''}`}>
      <img src={`${base}pieces/celtic/${color === 'white' ? 'w' : 'b'}K.svg`} alt="" />
      <span>
        <b>{title ?? (state === 'good' ? 'Richtig!' : state === 'bad' ? 'Nicht ganz' : `${color === 'white' ? 'Weiß' : 'Schwarz'} am Zug`)}</b>
        {task && <small>{task}</small>}
      </span>
    </div>
  )
}
