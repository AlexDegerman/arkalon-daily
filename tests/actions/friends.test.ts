import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { mockResolveCoreId, mockFetch, HUB_URL, SECRET } = vi.hoisted(() => {
  const hubUrl = 'http://hub.test'
  const secret = 'test-secret'
  process.env.INTERNAL_NETWORK_URL = hubUrl
  process.env.INTERNAL_SERVICE_SECRET = secret
  return {
    mockResolveCoreId: vi.fn(),
    mockFetch: vi.fn(),
    HUB_URL: hubUrl,
    SECRET: secret
  }
})

vi.mock('@/lib/friendsSession', () => ({
  resolveCoreId: mockResolveCoreId
}))

import * as friendsModule from '@/app/actions/friends'

const CALLER_ID = '11111111-1111-4111-8111-111111111111'
const OTHER_ID = '22222222-2222-4222-8222-222222222222'

const EXPECTED_EXPORTS = [
  'blockUser',
  'cancelRequest',
  'getBlocked',
  'getFriends',
  'getMessages',
  'getPending',
  'getSummary',
  'markRead',
  'removeFriend',
  'reportPresence',
  'reportUser',
  'respondToRequest',
  'sendMessage',
  'sendRequest',
  'setNote',
  'unblockUser'
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', mockFetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('friends actions', () => {
  it('exports exactly the 16 action functions', () => {
    const keys = Object.keys(friendsModule).sort()
    expect(keys).toEqual(EXPECTED_EXPORTS)
    for (const key of keys) {
      expect(typeof friendsModule[key as keyof typeof friendsModule]).toBe(
        'function'
      )
    }
  })

  it('returns empty or signed-out results without calling fetch when signed out', async () => {
    mockResolveCoreId.mockResolvedValue(null)

    await expect(friendsModule.getFriends()).resolves.toEqual({
      friends: [],
      meta: { count: 0, limit: 0 }
    })
    await expect(friendsModule.removeFriend(OTHER_ID)).resolves.toEqual({
      success: false,
      error: 'Not signed in.'
    })
    await expect(friendsModule.reportPresence(true)).resolves.toBeUndefined()
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('posts removeFriend with secret header and session coreId when signed in', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true })
    } as Response)

    const res = await friendsModule.removeFriend(OTHER_ID)
    expect(res).toEqual({ success: true })
    expect(mockFetch).toHaveBeenCalledTimes(1)

    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toBe(`${HUB_URL}/api/friends/remove`)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['x-internal-secret']).toBe(
      SECRET
    )
    expect(JSON.parse(init.body as string)).toEqual({
      coreId: CALLER_ID,
      otherCoreId: OTHER_ID
    })
  })

  it('sends the daily app slug in reportPresence and reportUser', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true })
    } as Response)

    await friendsModule.reportPresence(true)
    const presenceBody = JSON.parse(mockFetch.mock.calls[0][1].body as string)
    expect(presenceBody.app).toBe('daily')

    await friendsModule.reportUser(
      OTHER_ID,
      'spam' as Parameters<typeof friendsModule.reportUser>[1],
      'details'
    )
    const reportBody = JSON.parse(mockFetch.mock.calls[1][1].body as string)
    expect(reportBody.source).toBe('daily')
  })

  it('returns network error on sendRequest and rejects on getFriends when fetch rejects', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    mockFetch.mockRejectedValue(new Error('network down'))

    await expect(friendsModule.sendRequest('PlayerOne')).resolves.toEqual({
      success: false,
      error: 'Could not reach the network. Try again.'
    })
    await expect(friendsModule.getFriends()).rejects.toThrow()
  })

  it('forwards a hub 200 failure payload unchanged', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: false, error: 'Already friends' })
    } as Response)

    await expect(friendsModule.sendRequest('PlayerOne')).resolves.toEqual({
      success: false,
      error: 'Already friends'
    })
  })
})
