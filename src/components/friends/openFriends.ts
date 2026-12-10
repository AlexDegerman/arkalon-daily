import { getOrCreateDailyPlayer } from '@/app/actions/getOrCreateDailyPlayer'
import { useUiStore } from '@/app/stores/uiStore'

let identityReady: Promise<void> | null = null

// Provisions the shared identity before the first open, so a first visit is never signed out
export async function openFriends(): Promise<void> {
  identityReady ??= getOrCreateDailyPlayer()
    .then(() => undefined)
    .catch(() => {
      identityReady = null
    })
  await identityReady
  useUiStore.getState().setFriendsDrawerOpen(true)
}
