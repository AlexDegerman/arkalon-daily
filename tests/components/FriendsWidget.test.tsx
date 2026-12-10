import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { TopNavDeck } from '@/components/layout/TopNavDeck'
import { FriendsBridge } from '@/components/friends/FriendsBridge'
import { useUiStore } from '@/app/stores/uiStore'

const {
  mockUseFriendsSummary,
  mockUsePresenceHeartbeat,
  mockGetOrCreateDailyPlayer
} = vi.hoisted(() => ({
  mockUseFriendsSummary: vi.fn(),
  mockUsePresenceHeartbeat: vi.fn(),
  mockGetOrCreateDailyPlayer: vi.fn()
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  )
}))

vi.mock('@alexdegerman/arkalonfriends', () => ({
  useFriendsSummary: mockUseFriendsSummary,
  usePresenceHeartbeat: mockUsePresenceHeartbeat,
  FriendsDrawer: ({
    app,
    open,
    onClose
  }: {
    app: string
    open: boolean
    onClose: () => void
  }) => (
    <div data-testid="friends-drawer" data-app={app} data-open={String(open)}>
      <button data-testid="close-friends-drawer" onClick={onClose}>
        Close
      </button>
    </div>
  )
}))

vi.mock('@/hooks/useActiveView', () => ({
  useActiveView: () => 'home'
}))

vi.mock('@/components/ui/SoundControlButton', () => ({
  SoundControlButton: () => <div data-testid="sound-control" />
}))

vi.mock('@/app/actions/getOrCreateDailyPlayer', () => ({
  getOrCreateDailyPlayer: mockGetOrCreateDailyPlayer
}))

vi.mock('@/app/actions/friends', () => ({
  getSummary: vi.fn(),
  reportPresence: vi.fn()
}))

function renderWidget() {
  return render(
    <>
      <TopNavDeck />
      <FriendsBridge />
    </>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  useUiStore.setState({ friendsDrawerOpen: false })
  mockGetOrCreateDailyPlayer.mockResolvedValue({
    coreId: '11111111-1111-4111-8111-111111111111',
    displayName: 'Player'
  })
  mockUseFriendsSummary.mockReturnValue({
    total: 0,
    incomingRequests: 0,
    unreadMessages: 0
  })
})

describe('friends widget', () => {
  it('shows the pip when total is above 0 and hides it at 0', () => {
    const { rerender } = renderWidget()
    expect(
      screen.queryByRole('img', { name: /friend requests/i })
    ).not.toBeInTheDocument()

    mockUseFriendsSummary.mockReturnValue({
      total: 3,
      incomingRequests: 1,
      unreadMessages: 2
    })
    rerender(
      <>
        <TopNavDeck />
        <FriendsBridge />
      </>
    )

    const pip = screen.getByRole('img', {
      name: '1 friend requests, 2 unread messages'
    })
    expect(pip).toHaveTextContent('3')
  })

  it('opens the drawer on click and closes it via onClose', async () => {
    renderWidget()
    const drawer = screen.getByTestId('friends-drawer')
    expect(drawer).toHaveAttribute('data-open', 'false')

    fireEvent.click(screen.getByRole('button', { name: /friends/i }))

    await waitFor(() => {
      expect(drawer).toHaveAttribute('data-open', 'true')
    })

    fireEvent.click(screen.getByTestId('close-friends-drawer'))
    expect(drawer).toHaveAttribute('data-open', 'false')
  })

  it('passes daily as the app slug to FriendsDrawer', () => {
    renderWidget()
    expect(screen.getByTestId('friends-drawer')).toHaveAttribute(
      'data-app',
      'daily'
    )
  })
})
