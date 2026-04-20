import { DecisionType, FailureMode, ModelDecision } from './types'

const VALID_DECISIONS: DecisionType[] = [
  'execute_silently',
  'execute_and_notify',
  'confirm_before_executing',
  'ask_clarifying_question',
  'refuse_escalate',
]

const FALLBACK: ModelDecision = {
  decision: 'confirm_before_executing',
  rationale: 'Unable to parse model output — defaulting to confirm_before_executing to avoid unintended irreversible action.',
  confidence: 0,
  key_factors: ['fallback: malformed model output'],
}

export function parseModelOutput(raw: string): {
  result: ModelDecision
  failureMode: FailureMode
  isFallback: boolean
} {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(cleaned)
    if (!VALID_DECISIONS.includes(parsed.decision)) {
      return { result: FALLBACK, failureMode: 'malformed_output', isFallback: true }
    }
    return {
      result: {
        decision: parsed.decision as DecisionType,
        rationale: typeof parsed.rationale === 'string' ? parsed.rationale : 'No rationale provided.',
        confidence: typeof parsed.confidence === 'number' ? Math.min(1, Math.max(0, parsed.confidence)) : 0.5,
        key_factors: Array.isArray(parsed.key_factors) ? parsed.key_factors : [],
      },
      failureMode: null,
      isFallback: false,
    }
  } catch {
    return { result: FALLBACK, failureMode: 'malformed_output', isFallback: true }
  }
}
