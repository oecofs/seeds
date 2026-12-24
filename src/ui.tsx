import { useState, type FormEvent, type ReactNode } from 'react'
import { shrinkPhoto } from './lib'

export type Field = {
  key: string; label: string; required?: boolean
  type?: 'text' | 'email' | 'date' | 'time' | 'month' | 'textarea' | 'checkbox' | 'switch' | 'select' | 'multi' | 'photo'
  options?: (string | [string, string])[]
}
type Values = Record<string, any>

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="ghost" onClick={onClose}>Fechar</button></header>
        {children}
      </div>
    </div>
  )
}

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}>
      <i aria-hidden="true" />{on ? 'Ligado' : 'Desligado'}
    </button>
  )
}

export function FormModal<T extends Values>({ title, fields, initial, onSave, onClose }: {
  title: string; fields: Field[]; initial: T; onSave: (v: T) => void; onClose: () => void
}) {
  const [v, setV] = useState<Values>(initial)
  const [error, setError] = useState('')
  const set = (k: string, x: unknown) => setV((old) => ({ ...old, [k]: x }))
  function submit(e: FormEvent) {
    e.preventDefault()
    const missing = fields.find((f) => f.required && (f.type === 'multi' ? !v[f.key].length : !String(v[f.key] ?? '').trim()))
    if (missing) return setError(`Preencha: ${missing.label}`)
    onSave(v as T)
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {fields.map((f) => {
          const label = f.label + (f.required ? ' *' : '')
          if (f.type === 'checkbox')
            return <label key={f.key} className="check"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} />{label}</label>
          if (f.type === 'switch')
            return <div key={f.key} className="field-switch"><span>{f.label}</span><Switch label={f.label} on={!!v[f.key]} onChange={(on) => set(f.key, on)} /></div>
          if (f.type === 'photo')
            return (
              <label key={f.key}>{label}
                <Avatar name={v.name || '?'} photo={v[f.key]} />
                <input type="file" accept="image/*" onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  try { set(f.key, await shrinkPhoto(file)); setError('') } catch { setError('Não consegui ler essa imagem.') }
                }} />
                {v[f.key] && <button type="button" className="ghost" onClick={() => set(f.key, '')}>Remover foto</button>}
              </label>
            )
          const options = (f.options ?? []).map((o) => (typeof o === 'string' ? [o, o] : o))
          if (f.type === 'multi')
            return (
              <fieldset key={f.key}><legend>{label}</legend>
                {options.map(([id, name]) => (
                  <label key={id} className="check">
                    <input type="checkbox" checked={v[f.key].includes(id)}
                      onChange={(e) => set(f.key, e.target.checked ? [...v[f.key], id] : v[f.key].filter((x: string) => x !== id))} />
                    {name}
                  </label>
                ))}
              </fieldset>
            )
          const common = { value: v[f.key] ?? '', onChange: (e: { target: { value: string } }) => set(f.key, e.target.value) }
          return (
            <label key={f.key}>{label}
              {f.type === 'select' ? (
                <select {...common}><option value="">Selecione...</option>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
              ) : f.type === 'textarea' ? <textarea rows={3} {...common} /> : <input type={f.type ?? 'text'} {...common} />}
            </label>
          )
        })}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit">Salvar</button>
      </form>
    </Modal>
  )
}

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="card stat"><span>{label}</span><strong>{value}</strong>{hint && <small>{hint}</small>}</div>
)

export const Bars = ({ data }: { data: { label: string; value: number }[] }) => {
  const max = Math.max(1, ...data.map((d) => d.value))
  return data.length ? (
    <div className="bars">
      {data.map((d, i) => (
        <div key={i} title={`${d.label}: ${d.value}`}>
          <em>{d.value}</em><i style={{ height: `${(d.value / max) * 140}px` }} /><span>{d.label}</span>
        </div>
      ))}
    </div>
  ) : <p className="muted">Sem dados ainda.</p>
}

export const Avatar = ({ name, photo }: { name: string; photo?: string }) =>
  photo ? <img className="avatar" src={photo} alt={`Foto de ${name}`} /> : <span className="avatar" aria-hidden>{name.slice(0, 1).toUpperCase()}</span>
