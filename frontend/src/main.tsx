import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { makeQueryClient } from './lib/queries'
import './index.css'

// Scrollbars take up room on Windows, on Linux and on Macs set to always show them; on other
// Macs they float over the page. The pipeline columns use this to keep their cards full width.
const probe = document.createElement('div')
probe.style.cssText = 'position:absolute;visibility:hidden;width:50px;height:50px;overflow:scroll;scrollbar-width:thin'
document.body.append(probe)
document.documentElement.classList.toggle('scrollbars-take-room', probe.offsetWidth > probe.clientWidth)
probe.remove()

const queryClient = makeQueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
