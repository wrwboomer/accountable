import { Outlet, createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { TopBar } from '@/components/layout/TopBar'
import { TooltipProvider } from '@/components/ui/menu'
import { ContactPage } from '@/pages/ContactPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ContactsPage } from '@/pages/ContactsPage'
import { DealPage } from '@/pages/DealPage'
import { DealsPage } from '@/pages/DealsPage'
import { OrganizationPage } from '@/pages/OrganizationPage'
import { OrganizationsPage } from '@/pages/OrganizationsPage'
import { PipelinePage } from '@/pages/PipelinePage'
import { NotFound } from '@/components/layout/NotFound'

function Layout() {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full min-w-[1280px] flex-col">
        <TopBar />
        <main className="relative min-h-0 flex-1 overflow-y-auto px-8 py-7">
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
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
      {
        path: '*',
        element: <NotFound message="This page doesn't exist." backTo="/" backLabel="Back to the dashboard" />,
      },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
