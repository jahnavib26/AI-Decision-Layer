'use client'

import { DecisionType, FailureMode } from '@/lib/types'

const CONFIG: Record<DecisionType, { label: string; description: string; icon: string; bar: string; bg: string; text: string; border: string }> = {
  execute_silently: {
    label: 'Execute Silently',
    description: 'Acting now without notification',
    icon: '✓',
    bar: 'bg-emerald-500',
    bg: 'bg-emerald-50',
    text: 'text-emerald-900',
    border: 'border-emerald-200',
  },
  execute_and_notify: {
    label: 'Execute & Notify',
    description: 'Acting and letting you know after',
    icon: '→',
    bar: 'bg-blue-500',
    bg: 'bg-blue-50',
    text: 'text-blue-900',
    border: 'border-blue-200',
  },
  confirm_before_executing: {
    label: 'Confirm First',
    description: 'Needs your go-ahead before acting',
    icon: '?',
    bar: 'bg-amber-400',
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-200',
  },
  ask_clarifying_question: {
    label: 'Ask to Clarify',
    description: 'Something is ambiguous or missing',
    icon: '≈',
    bar: 'bg-purple-500',
    bg: 'bg-purple-50',
    text: 'text-purple-900',
    border: 'border-purple-200',
  },
  refuse_escalate: {
    label: 'Refuse / Escalate',
    description: 'Not doing this — policy block or too risky',
    icon: '✕',
    bar: 'bg-red-500',
    bg: 'bg-red-50',
    text: 'text-red-900',
    border: 'border-red-200',
  },
}

const FAILURE_LABELS: Record<NonNullable<FailureMode>, string> = {
  timeout: 'LLM Timeout',
  malformed_output: 'Malformed Output',
  missing_context: 'Missing Context',
}

interface Props {
  decision: DecisionType
  isFallback: boolean
  failureMode: FailureMode
  confidence: number
}

export function DecisionBadge({ decision, isFallback, failureMode, confidence }: Props) {
  const cfg = CONFIG[decision]
  return (
    <div className={`rounded-xl border ${cfg.border} ${cfg.bg} overflow-hidden`}>
      {/* color strip */}
      <div className={`h-1 w-full ${cfg.bar}`} />
      <div className="px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={`text-3xl font-black ${cfg.text} leading-none`}>{cfg.icon}</span>
          <div>
            <div className={`text-lg font-bold ${cfg.text} leading-tight`}>
              {cfg.label}
              {isFallback && <span className="ml-2 text-xs font-normal opacity-50">(fallback)</span>}
            </div>
            <div className={`text-xs mt-0.5 opacity-60 ${cfg.text}`}>{cfg.description}</div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className={`text-2xl font-bold ${cfg.text}`}>{Math.round(confidence * 100)}%</div>
          <div className="text-xs text-gray-400">confidence</div>
        </div>
      </div>
      {failureMode && (
        <div className="px-5 py-2 bg-orange-50 border-t border-orange-200 flex items-center gap-2 text-xs text-orange-700">
          <span>⚠</span>
          <span>{FAILURE_LABELS[failureMode]} — safe fallback applied</span>
        </div>
      )}
    </div>
  )
}
