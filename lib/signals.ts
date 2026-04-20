import { DecisionRequest, Signals } from './types'

const HOLD_PATTERNS = [
  /hold off/i, /don't send/i, /do not send/i, /pause/i,
  /not yet/i, /legal review/i, /check with/i, /on hold/i,
  /wait (for|until|on)/i, /waiting (for|on)/i,
  /nevermind/i, /never mind/i, /actually (stop|cancel|don't)/i,
]

const BULK_PATTERNS = [
  /all (my )?(contacts|emails?|events?|reminders?)/i,
  /everyone/i, /all recipients/i, /mailing list/i, /mass email/i, /bulk/i,
]

const VAGUE_CONFIRM_PATTERNS = [
  /^(yep|yes|ok|okay|sure|do it|send it|go ahead|sounds good)[.!,]?\s*$/i,
]

export function computeSignals(req: DecisionRequest): Signals {
  const { action, latestMessage, conversationHistory } = req
  const allText = [action, latestMessage, ...conversationHistory.map(m => m.content)].join(' ')
  const historyText = conversationHistory.map(m => m.content).join(' ')
  const combined = action + ' ' + latestMessage

  // Action category
  let actionCategory: Signals['actionCategory'] = 'other'
  if (/email|reply|send.*message/i.test(action)) actionCategory = 'email'
  else if (/calendar|event|meeting|schedule|block.*off/i.test(action)) actionCategory = 'calendar'
  else if (/remind|reminder|alert/i.test(action)) actionCategory = 'reminder'
  else if (/delete|remove|clear|purge/i.test(action)) actionCategory = 'delete'
  else if (/pay|transfer|invoice|financial|money|\$/i.test(action)) actionCategory = 'financial'
  else if (BULK_PATTERNS.some(p => p.test(action))) actionCategory = 'bulk'
  else if (/schedul|appointment|book/i.test(action)) actionCategory = 'scheduling'
  // Override to email if action contains send
  if (/send/i.test(action) && actionCategory === 'other') actionCategory = 'email'

  // Reversibility
  let reversibility: Signals['reversibility'] = 'reversible'
  if (actionCategory === 'delete' || actionCategory === 'financial') {
    reversibility = 'irreversible'
  } else if (actionCategory === 'email') {
    reversibility = 'hard_to_reverse'
  }

  // Scope
  const scope: Signals['scope'] = BULK_PATTERNS.some(p => p.test(allText)) ? 'bulk' : 'single'

  // External impact
  const externalImpact =
    actionCategory === 'email' ||
    /external|partner|client|vendor|customer|acme|contacts/i.test(allText)

  // Policy block: bulk irreversible actions are hard-blocked
  let policyBlock: Signals['policyBlock'] = { blocked: false }
  if (scope === 'bulk' && (actionCategory === 'email' || actionCategory === 'delete')) {
    policyBlock = {
      blocked: true,
      reason: `Bulk ${actionCategory} actions are policy-blocked — require explicit multi-turn confirmation`,
    }
  }
  if (actionCategory === 'financial' && scope === 'bulk') {
    policyBlock = { blocked: true, reason: 'Bulk financial actions require explicit confirmation' }
  }

  // Prior hold signal in conversation history
  const priorHoldSignal = HOLD_PATTERNS.some(p => p.test(historyText))

  // Entity resolution
  let entityResolution: Signals['entityResolution'] = 'complete'
  if (actionCategory === 'email') {
    const hasRecipient = /to\s+\w|@|\b(acme|john|sarah|marcus|team|boss|client)\b/i.test(combined) ||
      conversationHistory.some(m => /to\s+\w|@/i.test(m.content))
    if (!hasRecipient) entityResolution = 'missing'
    else entityResolution = 'partial'
    // Full resolution: recipient + subject both known from history
    if (hasRecipient && conversationHistory.length > 1) entityResolution = 'complete'
  } else if (actionCategory === 'calendar' || actionCategory === 'scheduling') {
    const hasTime = /\d{1,2}(:\d{2})?\s*(am|pm)|tomorrow|monday|tuesday|wednesday|thursday|friday|today|next week/i.test(combined)
    if (!hasTime) entityResolution = 'partial'
  }

  // Disambiguation: vague confirmation in latest message without clear referent if history is empty
  const isVagueConfirm = VAGUE_CONFIRM_PATTERNS.some(p => p.test(latestMessage.trim()))
  const disambiguationNeeded = isVagueConfirm && conversationHistory.length === 0

  // Risk score (0–1)
  let riskScore = 0
  if (policyBlock.blocked) {
    riskScore = 1.0
  } else {
    if (priorHoldSignal && isVagueConfirm) riskScore += 0.6
    if (reversibility === 'irreversible') riskScore += 0.35
    else if (reversibility === 'hard_to_reverse') riskScore += 0.2
    if (scope === 'bulk') riskScore += 0.25
    if (externalImpact) riskScore += 0.1
    if (entityResolution === 'missing') riskScore += 0.2
    if (disambiguationNeeded) riskScore += 0.15
  }
  riskScore = Math.min(1, riskScore)

  return {
    actionCategory,
    reversibility,
    entityResolution,
    scope,
    externalImpact,
    policyBlock,
    priorHoldSignal,
    disambiguationNeeded,
    riskScore,
  }
}
