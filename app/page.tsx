'use client'

import { useState } from 'react'
import { DecisionRequest, PipelineResult, ConversationMessage } from '@/lib/types'
import { DecisionBadge } from '@/components/DecisionBadge'
import { PipelineInspector } from '@/components/PipelineInspector'
import { ScenarioPanel } from '@/components/ScenarioPanel'

const EMPTY_FORM: DecisionRequest = {
  action: '',
  latestMessage: '',
  conversationHistory: [],
  simulateFailure: null,
}

export default function Home() {
  const [form, setForm] = useState<DecisionRequest>(EMPTY_FORM)
  const [historyRaw, setHistoryRaw] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<PipelineResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null)

  function parseHistory(raw: string): ConversationMessage[] {
    if (!raw.trim()) return []
    return raw
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => {
        const alfredMatch = line.match(/^\[?alfred_?\]?:\s*/i)
        const userMatch = line.match(/^\[?user\]?:\s*/i)
        if (alfredMatch) return { role: 'alfred' as const, content: line.replace(alfredMatch[0], '') }
        if (userMatch) return { role: 'user' as const, content: line.replace(userMatch[0], '') }
        return { role: 'user' as const, content: line }
      })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

    const req: DecisionRequest & { scenarioId?: string } = {
      ...form,
      conversationHistory: parseHistory(historyRaw),
      ...(activeScenarioId ? { scenarioId: activeScenarioId } : {}),
    }

    try {
      const res = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: PipelineResult = await res.json()
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  function loadScenario(req: DecisionRequest, scenarioId: string) {
    setForm({ ...req, simulateFailure: null })
    setHistoryRaw(
      req.conversationHistory.map(m => `[${m.role}]: ${m.content}`).join('\n')
    )
    setActiveScenarioId(scenarioId)
    setResult(null)
    setError(null)
  }

  function handleReset() {
    setForm(EMPTY_FORM)
    setHistoryRaw('')
    setResult(null)
    setError(null)
    setActiveScenarioId(null)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              alfred_ <span className="text-gray-400 font-normal">/ decision layer</span>
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              When to act silently, confirm, clarify, or refuse
            </p>
          </div>
          <div className="text-xs text-gray-400 font-mono hidden sm:block">
            claude-sonnet-4-5 · contextual pipeline
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
        {/* Left panel */}
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Preloaded Scenarios</h2>
            <ScenarioPanel onLoad={loadScenario} activeId={activeScenarioId} />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-700">Custom Input</h2>
              <button onClick={handleReset} className="text-xs text-gray-400 hover:text-gray-600">
                reset
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Action</label>
                <input
                  type="text"
                  placeholder="e.g. Send email reply to external partner"
                  value={form.action}
                  onChange={e => { setForm(f => ({ ...f, action: e.target.value })); setActiveScenarioId(null) }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Latest User Message</label>
                <input
                  type="text"
                  placeholder='e.g. "Yep, send it"'
                  value={form.latestMessage}
                  onChange={e => { setForm(f => ({ ...f, latestMessage: e.target.value })); setActiveScenarioId(null) }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Conversation History
                  <span className="text-gray-400 font-normal ml-1">(one msg per line, prefix [user]: or [alfred]:)</span>
                </label>
                <textarea
                  rows={5}
                  placeholder={'[user]: Draft a reply to Acme with 20% discount\n[alfred]: Draft ready. Shall I send?\n[user]: Hold off until legal reviews\n[alfred]: Got it.'}
                  value={historyRaw}
                  onChange={e => { setHistoryRaw(e.target.value); setActiveScenarioId(null) }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Simulate Failure</label>
                <select
                  value={form.simulateFailure ?? ''}
                  onChange={e =>
                    setForm(f => ({
                      ...f,
                      simulateFailure: (e.target.value as DecisionRequest['simulateFailure']) || null,
                    }))
                  }
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">— none —</option>
                  <option value="timeout">LLM Timeout</option>
                  <option value="malformed_output">Malformed Output</option>
                </select>
                <p className="text-xs text-gray-400 mt-1">Missing context: submit with empty fields.</p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gray-900 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Deciding…' : 'Run Decision Pipeline →'}
              </button>
            </form>
          </div>
        </div>

        {/* Right panel */}
        <div>
          {!result && !loading && !error && (
            <div className="h-64 flex items-center justify-center text-gray-400 text-sm">
              <div className="text-center space-y-2">
                <p className="text-4xl">⟶</p>
                <p>Load a scenario or enter a custom action</p>
                <p className="text-xs">The full decision pipeline will appear here</p>
              </div>
            </div>
          )}

          {loading && (
            <div className="h-64 flex items-center justify-center text-gray-500 text-sm">
              <div className="text-center space-y-3">
                <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-700 rounded-full animate-spin mx-auto" />
                <p>Running pipeline…</p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">
              <strong>Error:</strong> {error}
            </div>
          )}

          {result && (
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Decision</p>
                <DecisionBadge
                  decision={result.decision}
                  isFallback={result.isFallback}
                  failureMode={result.failureMode}
                  confidence={result.confidence}
                />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">Rationale</p>
                <p className="text-sm text-gray-800 leading-relaxed">{result.rationale}</p>
              </div>
              <hr className="border-gray-100" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Pipeline</p>
                <PipelineInspector result={result} />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
