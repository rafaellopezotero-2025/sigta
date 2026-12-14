import { ArrowUpRight, CalendarDays, HeartPulse, ShieldCheck, Sparkles } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'

const principles = [
  { icon: CalendarDays, title: 'Organización', text: 'Agendas claras para acompañar cada etapa de la atención.' },
  { icon: HeartPulse, title: 'Cuidado', text: 'Una experiencia pensada alrededor de las personas.' },
  { icon: ShieldCheck, title: 'Confianza', text: 'Información protegida con responsabilidad institucional.' },
]

export function HomePage() {
  return <div className="home-page"><section className="hero" aria-labelledby="hero-title"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line" /> Gestión de atención ambulatoria</div><h1 id="hero-title">Una atención<br /><span>mejor organizada.</span></h1><p className="hero-description">SIGTA — Sistema Integral de Gestión de Turnos y Atención Ambulatoria — acompaña a los equipos de salud con una experiencia clara, cercana y ordenada.</p><a className="hero-link" href="#proposito">Conocé el propósito <ArrowUpRight size={17} /></a><div className="hero-note"><span className="note-icon"><Sparkles size={15} /></span><span>Una plataforma institucional<br /><strong>al servicio de una mejor atención.</strong></span></div></div><div className="hero-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core"><BrandMark /><span className="art-pulse pulse-one" /><span className="art-pulse pulse-two" /></div><div className="art-label label-top"><span className="status-dot" /> Atención coordinada</div><div className="art-label label-bottom"><span className="label-accent">+</span> Cada encuentro importa</div><div className="art-caption">CUIDADO<br />EN MOVIMIENTO</div></div></section><section className="principles" id="proposito" aria-label="Principios de SIGTA">{principles.map(({ icon: Icon, title, text }, index) => <article className="principle-card" key={title}><div className="principle-top"><span className="principle-icon"><Icon size={19} strokeWidth={1.8} /></span><span className="principle-number">0{index + 1}</span></div><h2>{title}</h2><p>{text}</p></article>)}</section></div>
}
