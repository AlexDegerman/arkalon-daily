'use client'

import {
  FriendsDrawer,
  useFriendsSummary,
  usePresenceHeartbeat
} from '@alexdegerman/arkalonfriends'
import * as friends from '@/app/actions/friends'
import { useUiStore } from '@/app/stores/uiStore'

// Keeps one shared heartbeat and summary poller alive on every page
// and hosts the friends drawer so it opens from anywhere
export function FriendsBridge() {
  usePresenceHeartbeat(friends.reportPresence)
  useFriendsSummary(friends.getSummary)
  const open = useUiStore((s) => s.friendsDrawerOpen)
  const setFriendsDrawerOpen = useUiStore((s) => s.setFriendsDrawerOpen)

  return (
    <FriendsDrawer
      {...friends}
      app="daily"
      open={open}
      onClose={() => setFriendsDrawerOpen(false)}
    />
  )
}
