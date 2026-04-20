export type DecisionType =
  | 'execute_silently'
  | 'execute_and_notify'
  | 'confirm_before_executing'
  | 'ask_clarifying_question'
  | 'refuse_escalate'

export type FailureMode = 'timeout' | 'malformed_output' | 'missing_context' | null

export interface ConversationMessage {
  role: 'user' | 'alfred'
  content: string
  timestamp?: string
}

export interface DecisionRequest {
  action: string
  latestMessage: string
  conversationHistory: ConversationMessage[]
  userContext?: { name?: string }
  simulateFailure?: 'timeout' | 'malformed_output' | null
}

export interface Signals {
  actionCategory: 'email' | 'calendar' | 'reminder' | 'delete' | 'financial' | 'bulk' | 'scheduling' | 'other'
  reversibility: 'irreversible' | 'hard_to_reverse' | 'reversible'
  entityResolution: 'complete' | 'partial' | 'missing'
  scope: 'single' | 'bulk'
  externalImpact: boolean
  policyBlock: { blocked: boolean; reason?: string }
  priorHoldSignal: boolean
  disambiguationNeeded: boolean
  riskScore: number
}

export interface ModelDecision {
  decision: DecisionType
  rationale: string
  confidence: number
  key_factors: string[]
}

export interface PipelineResult {
  inputs: DecisionRequest
  signals: Signals
  prompt: string
  rawModelOutput: string
  decision: DecisionType
  rationale: string
  confidence: number
  keyFactors: string[]
  failureMode: FailureMode
  isFallback: boolean
  processingTimeMs: number
  id?: string
}
