import { Settings, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmCancel, ConfirmDialog } from '@/components/ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { api, ApiError } from '@/lib/api'
import { useRefreshAfterChange } from '@/lib/queries'

/** The Settings menu has one item, Start fresh (BR-10). */
export function SettingsMenu() {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const refresh = useRefreshAfterChange()
  const navigate = useNavigate()

  async function startFresh() {
    setBusy(true)
    try {
      // The backend needs this confirmation, so another website can't trigger Start fresh.
      await api.post('/api/data/clear', { confirm: true })
      await refresh()
      setConfirming(false)
      navigate('/')
      toast.success('All data deleted')
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label="Settings"
            className="grid size-9 place-items-center rounded-control text-sea-mist hover:bg-white/10 hover:text-white"
          >
            <Settings size={19} />
          </button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => setConfirming(true)}>
            <Trash2 size={15} className="text-muted" />
            Start fresh
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Start fresh?"
        footer={
          <>
            <ConfirmCancel asChild>
              <Button variant="secondary">Cancel</Button>
            </ConfirmCancel>
            <Button variant="danger" onClick={startFresh} disabled={busy}>
              Delete everything
            </Button>
          </>
        }
      >
        This deletes every organization, contact, deal and activity, including the sample data.
        This can't be undone.
      </ConfirmDialog>
    </>
  )
}
