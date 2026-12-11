import { Outlet } from 'react-router'
import { BrandMark } from '../components/BrandMark'

export function AppLayout() {
  return <div className="site-shell"><header className="site-header"><a className="brand" href="/" aria-label="SIGTA, inicio"><BrandMark /><span className="brand-name">SIGTA<span className="brand-dot">.</span></span></a><div className="header-context"><span className="status-dot" /> Plataforma institucional</div></header><main><Outlet /></main><footer className="site-footer"><span>SIGTA · Sistema Integral de Gestión de Turnos y Atención Ambulatoria</span><span>Entre Ríos, Argentina</span></footer></div>
}
