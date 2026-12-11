import { Link } from 'react-router'

export function NotFoundPage() { return <section className="not-found"><span className="eyebrow">SIGTA · navegación</span><h1>No encontramos<br /><span>esta página.</span></h1><p>La dirección puede haber cambiado o no estar disponible todavía.</p><Link className="hero-link" to="/">Volver al inicio</Link></section> }
