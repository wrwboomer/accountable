import { Outlet, createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { TopBar } from '@/components/layout/TopBar'
import { TooltipProvider } from '@/components/ui/menu'
import { PipelinePage } from '@/pages/PipelinePage'

function Layout() {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full min-w-[1280px] flex-col">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto px-8 py-7">
          <Outlet />
        </main>
      </div>
      <Toaster position="bottom-right" duration={4000} toastOptions={{ className: 'font-sans' }} />
    </TooltipProvider>
  )
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <p>Dashboard</p> },
      { path: '/pipeline', element: <PipelinePage /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
