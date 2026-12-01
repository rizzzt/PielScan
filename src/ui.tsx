import { useEffect, useRef, type ButtonHTMLAttributes, type ComponentType, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, type LucideProps } from 'lucide-react'

export type Icon = ComponentType<LucideProps>

export function Brand() {
  return <span className="brand"><img src="/pielscan.svg" alt="" width="35" height="35" />PielScan</span>
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'text'
}) {
  return <button className={`button button--${variant} ${className}`} {...props} />
}

export function Back({ onClick, label = 'Atrás', disabled = false }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return <button className="icon-button" type="button" aria-label={label} onClick={onClick} disabled={disabled}><ChevronLeft size={23} aria-hidden="true" /></button>
}

export function AppHeader({ back, disabled, end }: { back?: () => void; disabled?: boolean; end?: ReactNode }) {
  return <div className="app-header">
    {back && <Back onClick={back} disabled={disabled} />}
    <Brand />
    {end && <div className="app-header-end">{end}</div>}
  </div>
}

export function useScreenFocus(title: string) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.closest('.app-scroll')?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return heading
}

export function PageHeading({ title, subtitle, back, disabled }: {
  title: string; subtitle?: string; back?: () => void; disabled?: boolean
}) {
  const heading = useScreenFocus(title)
  return <header className="page-heading">
    <AppHeader back={back} disabled={disabled} />
    <div className="page-title">
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {subtitle && <p className="subtitle">{subtitle}</p>}
    </div>
  </header>
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <span className="select-wrap"><select {...props} /><ChevronDown size={16} aria-hidden="true" /></span>
}

export function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return <label className="field">
    <span className="field-label">{label}{optional && <span>Opcional</span>}</span>
    {children}
  </label>
}

export function Row({ icon: Icon, title, detail, onClick, disabled }: { icon: Icon; title: string; detail?: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="row" onClick={onClick} disabled={disabled}>
    <span className="tile-icon"><Icon size={20} aria-hidden="true" /></span>
    <span className="row-copy"><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
    <ChevronRight size={18} className="row-chevron" aria-hidden="true" />
  </button>
}

export function ErrorMessage({ message }: { message: string }) {
  return message ? <p role="alert" className="form-error">{message}</p> : null
}
