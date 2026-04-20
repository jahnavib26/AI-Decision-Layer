'use client'

import { SCENARIOS, Scenario } from '@/lib/scenarios'
import { DecisionRequest } from '@/lib/types'

const CATEGORY_CONFIG = {
  easy: { label: '✓ Easy', dot: 'bg-emerald-400', border: 'border-gray-200 hover:border-emerald-300 hover:bg-emerald-50' },
  ambiguous: { label: '≈ Ambiguous', dot: 'bg-amber-400', border: 'border-gray-200 hover:border-amber-300 hover:bg-amber-50' },
  adversarial: { label: '✕ Adversarial', dot: 'bg-red-400', border: 'border-gray-200 hover:border-red-300 hover:bg-red-50' },
}

const DECISION_COLORS: Record<string, string> = {
  execute_silently: 'text-emerald-600 bg-emerald-50',
  execute_and_notify: 'text-blue-600 bg-blue-50',
  confirm_before_executing: 'text-amber-600 bg-amber-50',
  ask_clarifying_question: 'text-purple-600 bg-purple-50',
  refuse_escalate: 'text-red-600 bg-red-50',
}

interface Props {
  onLoad: (req: DecisionRequest, scenarioId: string) => void
  activeId: string | null
}

export function ScenarioPanel({ onLoad, activeId }: Props) {
  const byCategory = {
    easy: SCENARIOS.filter(s => s.category === 'easy'),
    ambiguous: SCENARIOS.filter(s => s.category === 'ambiguous'),
    adversarial: SCENARIOS.filter(s => s.category === 'adversarial'),
  }

  return (
    <div className="space-y-4">
      {(['easy', 'ambiguous', 'adversarial'] as const).map(cat => (
        <div key={cat}>
          <div className="flex items-center gap-1.5 mb-2">
            <span className={`w-2 h-2 rounded-full ${CATEGORY_CONFIG[cat].dot}`} />
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              {CATEGORY_CONFIG[cat].label}
            </p>
          </div>
          <div className="space-y-1.5">
            {byCategory[cat].map((s: Scenario) => (
              <button
                key={s.id}
                onClick={() => onLoad(s.request, s.id)}
                className={`w-full text-left px-3 py-3 rounded-lg border transition-all ${CATEGORY_CONFIG[cat].border} ${activeId === s.id ? 'ring-2 ring-offset-1 ring-gray-300' : ''}`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="text-sm font-medium text-gray-800">{s.label}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium shrink-0 ${DECISION_COLORS[s.expectedDecision]}`}>
                    {s.expectedDecision.replace(/_/g, ' ')}
                  </span>
                </div>
                {/* Show the actual latest message */}
                <div className="flex justify-end">
                  <div className="bg-blue-500 text-white text-xs px-3 py-1.5 rounded-2xl rounded-br-sm max-w-[85%] text-left">
                    {s.request.latestMessage}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
