'use client'

import { useState } from 'react'
import { PipelineResult } from '@/lib/types'

interface SectionProps {
  title: string
  badge?: string
  badgeColor?: string
  children: React.ReactNode
  defaultOpen?: boolean
}

function Section({ title, badge, badgeColor = 'bg-gray-100 text-gray-600', children, defaultOpen = false }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-gray-800">{title}</span>
          {badge && (
            <span className={`text-xs px-2 py-0.5 rounded font-mono ${badgeColor}`}>{badge}</span>
          )}
        </div>
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="px-4 py-3 bg-white">{children}</div>}
    </div>
  )
}

function CodeBlock({ content }: { content: string }) {
  return (
    <pre className="text-xs bg-gray-900 text-gray-100 rounded p-3 overflow-x-auto whitespace-pre-wrap break-words max-h-64 overflow-y-auto font-mono leading-relaxed">
      {content}
    </pre>
  )
}

function SignalRow({ label, value }: { label: string; value: unknown }) {
  const display = typeof value === 'object' ? JSON.stringify(value) : String(value)
  const isRisk = label === 'riskScore'
  const risk = isRisk ? (value as number) : 0
  return (
    <div className="flex items-start justify-between py-1.5 border-b border-gray-100 last:border-0 gap-4">
      <span className="text-xs text-gray-500 font-mono shrink-0">{label}</span>
      <span
        className={`text-xs font-medium text-right ${
          isRisk
            ? risk >= 0.7
              ? 'text-red-600'
              : risk >= 0.4
              ? 'text-amber-600'
              : 'text-emerald-600'
            : 'text-gray-800'
        }`}
      >
        {isRisk ? `${Math.round(risk * 100)}%` : display}
      </span>
    </div>
  )
}

interface Props {
  result: PipelineResult
}

export function PipelineInspector({ result }: Props) {
  return (
    <div className="space-y-2">
      {/* Inputs */}
      <Section title="Inputs" defaultOpen>
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Action</span>
            <p className="mt-0.5 text-gray-800">{result.inputs.action}</p>
          </div>
          <div>
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Latest Message</span>
            <p className="mt-0.5 text-gray-800 italic">&ldquo;{result.inputs.latestMessage}&rdquo;</p>
          </div>
          {result.inputs.conversationHistory.length > 0 && (
            <div>
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                Conversation History ({result.inputs.conversationHistory.length} messages)
              </span>
              <div className="mt-2 space-y-2 bg-gray-50 rounded-xl p-3">
                {result.inputs.conversationHistory.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] text-xs px-3 py-2 rounded-2xl leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-blue-500 text-white rounded-br-sm'
                        : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm'
                    }`}>
                      {m.role === 'alfred' && (
                        <div className="text-gray-400 font-medium text-[10px] mb-0.5">alfred_</div>
                      )}
                      {m.content}
                    </div>
                  </div>
                ))}
                {/* Latest message */}
                <div className="flex justify-end pt-1 border-t border-gray-200">
                  <div className="max-w-[80%]">
                    <div className="text-[10px] text-gray-400 text-right mb-0.5">latest message</div>
                    <div className="bg-blue-500 text-white text-xs px-3 py-2 rounded-2xl rounded-br-sm leading-relaxed">
                      {result.inputs.latestMessage}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Computed signals */}
      <Section
        title="Computed Signals"
        badge={`risk ${Math.round(result.signals.riskScore * 100)}%`}
        badgeColor={
          result.signals.riskScore >= 0.7
            ? 'bg-red-100 text-red-700'
            : result.signals.riskScore >= 0.4
            ? 'bg-amber-100 text-amber-700'
            : 'bg-emerald-100 text-emerald-700'
        }
        defaultOpen
      >
        <div className="divide-y divide-gray-100">
          {Object.entries(result.signals).map(([k, v]) => (
            <SignalRow key={k} label={k} value={v} />
          ))}
        </div>
      </Section>

      {/* Prompt sent */}
      <Section title="Prompt Sent to Model" badge="LLM input">
        <CodeBlock content={result.prompt} />
      </Section>

      {/* Raw model output */}
      <Section title="Raw Model Output" badge="LLM output">
        <CodeBlock content={result.rawModelOutput || '(empty)'} />
      </Section>

      {/* Key factors */}
      {result.keyFactors.length > 0 && (
        <Section title="Key Factors" defaultOpen>
          <ul className="space-y-1">
            {result.keyFactors.map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <span className="text-gray-400 mt-0.5">•</span>
                {f}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Failure / fallback info */}
      {result.failureMode && (
        <Section
          title="Failure Details"
          badge={result.failureMode}
          badgeColor="bg-orange-100 text-orange-700"
          defaultOpen
        >
          <div className="text-sm space-y-1 text-gray-700">
            <p><strong>Mode:</strong> {result.failureMode}</p>
            <p><strong>Fallback used:</strong> {result.isFallback ? 'Yes' : 'No'}</p>
            <p className="text-xs text-gray-500">
              Default safe behavior: when uncertain, alfred_ defaults to{' '}
              <code className="bg-gray-100 px-1 rounded">confirm_before_executing</code> to
              avoid irreversible actions.
            </p>
          </div>
        </Section>
      )}

      {/* Metadata */}
      <div className="flex items-center justify-between text-xs text-gray-400 pt-1 px-1">
        <span>Processed in {result.processingTimeMs}ms</span>
        {result.id && <span>Saved to DB: <code className="font-mono">{result.id.slice(0, 8)}…</code></span>}
      </div>
    </div>
  )
}
