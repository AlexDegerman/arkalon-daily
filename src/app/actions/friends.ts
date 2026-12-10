'use server'

import 'server-only'
import { createFriendActions } from '@alexdegerman/arkalonfriends/server'
import type { ReportReason } from '@alexdegerman/arkalonfriends'
import { resolveCoreId } from '@/lib/friendsSession'

const actions = createFriendActions({
  hubUrl: process.env.INTERNAL_NETWORK_URL ?? 'http://arkalon-network:3000',
  secret: process.env.INTERNAL_SERVICE_SECRET || '',
  app: 'daily',
  resolveCoreId
})

export async function getFriends() {
  return actions.getFriends()
}

export async function getPending() {
  return actions.getPending()
}

export async function getBlocked() {
  return actions.getBlocked()
}

export async function getSummary() {
  return actions.getSummary()
}

export async function getMessages(
  coreId: string,
  afterId?: string,
  beforeId?: string
) {
  return actions.getMessages(coreId, afterId, beforeId)
}

export async function sendRequest(query: string) {
  return actions.sendRequest(query)
}

export async function respondToRequest(requestId: string, accept: boolean) {
  return actions.respondToRequest(requestId, accept)
}

export async function removeFriend(coreId: string) {
  return actions.removeFriend(coreId)
}

export async function cancelRequest(requestId: string) {
  return actions.cancelRequest(requestId)
}

export async function blockUser(coreId: string) {
  return actions.blockUser(coreId)
}

export async function unblockUser(coreId: string) {
  return actions.unblockUser(coreId)
}

export async function reportUser(
  coreId: string,
  reason: ReportReason,
  details: string
) {
  return actions.reportUser(coreId, reason, details)
}

export async function setNote(coreId: string, note: string) {
  return actions.setNote(coreId, note)
}

export async function sendMessage(coreId: string, body: string) {
  return actions.sendMessage(coreId, body)
}

export async function markRead(friendCoreId: string, messageId: string) {
  return actions.markRead(friendCoreId, messageId)
}

export async function reportPresence(isInteraction: boolean) {
  return actions.reportPresence(isInteraction)
}
