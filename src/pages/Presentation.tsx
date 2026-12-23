import { useEffect, useState, type ReactNode } from 'react'

export type Slide = { title: string; body: ReactNode }

export const HBars = ({ data }: { data: { label: string; value: number; text?: string }[] }) => {
  const max = Math.max(1, ...data.map((d) => d.value))
  return data.length ? (
    <div className="hbars">
      {data.map((d) => (
        <div key={d.label} title={`${d.label}: ${d.text ?? d.value}`}>
          <span>{d.label}</span><i><b style={{ width: `${(d.value / max) * 100}%` }} /></i><em>{d.text ?? d.value}</em>
        </div>
      ))}
    </div>
  ) : <p className="muted">Sem dados neste ano.</p>
}

export const Numbers = ({ items }: { items: [string, ReactNode][] }) => (
  <div className="numbers">{items.map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
)

export function Presentation({ slides, onClose }: { slides: Slide[]; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const go = (step: number) => setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + step)))
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape') onClose()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  return (
    <div className="deck" role="dialog" aria-label="Apresentação do ano">
      {slides.map((s, i) => (
        <section key={s.title} className={i === index ? 'slide on' : 'slide'}>
          <h2>{s.title}</h2>
          {s.body}
        </section>
      ))}
      <div className="controls">
        <button className="ghost" onClick={() => go(-1)} disabled={index === 0}>Anterior</button>
        <span>{index + 1} / {slides.length}</span>
        <button className="ghost" onClick={() => go(1)} disabled={index === slides.length - 1}>Próximo</button>
        <button className="ghost" onClick={() => print()}>Salvar em PDF</button>
        <button className="ghost" onClick={onClose}>Fechar</button>
      </div>
    </div>
  )
}
