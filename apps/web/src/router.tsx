import { createBrowserRouter } from 'react-router'
import { AppLayout } from './app/AppLayout'
import { HomePage } from './features/home/HomePage'
import { NotFoundPage } from './features/home/NotFoundPage'
import { AccessPage } from './features/access/AccessPage'

export const router = createBrowserRouter([
  { path: '/', element: <AppLayout />, children: [
    { index: true, element: <AccessPage /> },
    { path: 'inicio', element: <HomePage /> },
  ] },
  { path: '*', element: <NotFoundPage /> },
])
