import { createBrowserRouter } from 'react-router'
import { AppLayout } from './app/AppLayout'
import { HomePage } from './features/home/HomePage'
import { NotFoundPage } from './features/home/NotFoundPage'

export const router = createBrowserRouter([
  { path: '/', element: <AppLayout />, children: [{ index: true, element: <HomePage /> }] },
  { path: '*', element: <NotFoundPage /> },
])
