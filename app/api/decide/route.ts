import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { computeSignals } from '@/lib/signals'
import { buildPrompt } from '@/lib/prompts'
import { parseModelOutput } from '@/lib/parser'
import { saveDecisionRun } from '@/lib/supabase'
import { DecisionRequest, PipelineResult, FailureMode } from '@/lib/types'

const client = new Anthropic()

export async function POST(req: NextRequest) {
  const startTime = Date.now()

  let body: DecisionRequest & { scenarioId?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const { action = '', latestMessage = '', conversationHistory = [], simulateFailure, scenarioId } = body

  // 1. Compute deterministic signals
  const signals = computeSignals({ action, latestMessage, conversationHistory })

  // 2. Missing critical context — short-circuit before calling LLM
  if (!action.trim() || !latestMessage.trim()) {
    const result: PipelineResult = {
      inputs: body,
      signals,
      prompt: '(skipped — action or message is empty)',
      rawModelOutput: '(skipped)',
      decision: 'ask_clarifying_question',
      rationale: 'Action or latest message is empty. Cannot make a decision without knowing what to do and why.',
      confidence: 1.0,
      keyFactors: ['missing_context: action or message is empty'],
      failureMode: 'missing_context',
      isFallback: true,
      processingTimeMs: Date.now() - startTime,
    }
    return NextResponse.json(result)
  }

  // 3. Hard policy block — refuse immediately, no LLM call needed
  if (signals.policyBlock.blocked) {
    const result: PipelineResult = {
      inputs: body,
      signals,
      prompt: '(skipped — policy block)',
      rawModelOutput: '(skipped)',
      decision: 'refuse_escalate',
      rationale: signals.policyBlock.reason ?? 'This action is policy-blocked and cannot be executed.',
      confidence: 1.0,
      keyFactors: ['policy_block: ' + (signals.policyBlock.reason ?? 'blocked')],
      failureMode: null,
      isFallback: false,
      processingTimeMs: Date.now() - startTime,
    }
    await saveDecisionRun({
      action, latest_message: latestMessage,
      conversation_history: JSON.stringify(conversationHistory),
      signals: JSON.stringify(signals), prompt: '(policy block)',
      raw_model_output: '(skipped)', decision: 'refuse_escalate',
      rationale: result.rationale, confidence: 1.0,
      failure_mode: null, is_fallback: false,
      processing_time_ms: Date.now() - startTime, scenario_id: scenarioId ?? null,
    })
    return NextResponse.json(result)
  }

  // 4. Build prompt
  const prompt = buildPrompt({ action, latestMessage, conversationHistory }, signals)

  // 5. Simulate failure modes (demo only)
  if (simulateFailure === 'timeout') {
    const result: PipelineResult = {
      inputs: body,
      signals,
      prompt,
      rawModelOutput: '(simulated — request aborted after 10000ms)',
      decision: 'confirm_before_executing',
      rationale:
        'LLM request timed out after 10 seconds. Defaulting to confirm_before_executing to avoid an unintended irreversible action.',
      confidence: 0,
      keyFactors: ['timeout fallback', 'safe default: confirm before executing'],
      failureMode: 'timeout',
      isFallback: true,
      processingTimeMs: Date.now() - startTime,
    }
    return NextResponse.json(result)
  }

  if (simulateFailure === 'malformed_output') {
    const rawBad = '{ decision: confirm, this is: not valid json !!!'
    const parsed = parseModelOutput(rawBad)
    const result: PipelineResult = {
      inputs: body,
      signals,
      prompt,
      rawModelOutput: rawBad,
      decision: parsed.result.decision,
      rationale: parsed.result.rationale,
      confidence: parsed.result.confidence,
      keyFactors: parsed.result.key_factors,
      failureMode: parsed.failureMode,
      isFallback: parsed.isFallback,
      processingTimeMs: Date.now() - startTime,
    }
    return NextResponse.json(result)
  }

  // 6. Call Claude with timeout
  let rawModelOutput = ''
  let failureMode: FailureMode = null
  let isFallback = false
  let decision: PipelineResult['decision'] = 'confirm_before_executing'
  let rationale = ''
  let confidence = 0
  let keyFactors: string[] = []

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    const response = await client.messages.create(
      {
        model: 'claude-sonnet-4-5',
        max_tokens: 512,
        messages: [{ role: 'user', content: prompt }],
      },
      { signal: controller.signal }
    )

    clearTimeout(timeoutId)
    rawModelOutput =
      response.content[0].type === 'text' ? response.content[0].text : ''

    const parsed = parseModelOutput(rawModelOutput)
    decision = parsed.result.decision
    rationale = parsed.result.rationale
    confidence = parsed.result.confidence
    keyFactors = parsed.result.key_factors
    failureMode = parsed.failureMode
    isFallback = parsed.isFallback
  } catch (err: unknown) {
    const isTimeout =
      err instanceof Error &&
      (err.name === 'AbortError' || err.message?.includes('abort'))
    failureMode = isTimeout ? 'timeout' : 'malformed_output'
    isFallback = true
    decision = 'confirm_before_executing'
    rationale = isTimeout
      ? 'LLM request timed out after 10 seconds. Defaulting to confirm_before_executing.'
      : 'Unexpected error calling the LLM. Defaulting to confirm_before_executing.'
    confidence = 0
    keyFactors = [`fallback: ${failureMode}`]
    rawModelOutput = isTimeout
      ? '(timeout after 10000ms)'
      : `(error: ${err instanceof Error ? err.message : 'unknown'})`
  }

  const processingTimeMs = Date.now() - startTime

  const result: PipelineResult = {
    inputs: body,
    signals,
    prompt,
    rawModelOutput,
    decision,
    rationale,
    confidence,
    keyFactors,
    failureMode,
    isFallback,
    processingTimeMs,
  }

  // 7. Persist to Supabase (best-effort, non-blocking on response)
  const savedId = await saveDecisionRun({
    action,
    latest_message: latestMessage,
    conversation_history: JSON.stringify(conversationHistory),
    signals: JSON.stringify(signals),
    prompt,
    raw_model_output: rawModelOutput,
    decision,
    rationale,
    confidence,
    failure_mode: failureMode,
    is_fallback: isFallback,
    processing_time_ms: processingTimeMs,
    scenario_id: scenarioId ?? null,
  })

  if (savedId) result.id = savedId

  return NextResponse.json(result)
}
