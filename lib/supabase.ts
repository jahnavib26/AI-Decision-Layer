import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null

export interface DecisionRunRow {
  action: string
  latest_message: string
  conversation_history: string
  signals: string
  prompt: string
  raw_model_output: string
  decision: string
  rationale: string
  confidence: number
  failure_mode: string | null
  is_fallback: boolean
  processing_time_ms: number
  scenario_id: string | null
}

export async function saveDecisionRun(data: DecisionRunRow): Promise<string | null> {
  if (!supabase) return null
  try {
    const { data: row, error } = await supabase
      .from('decision_runs')
      .insert(data)
      .select('id')
      .single()
    if (error) {
      console.error('Supabase insert error:', error.message)
      return null
    }
    return row?.id ?? null
  } catch (e) {
    console.error('Failed to save decision run:', e)
    return null
  }
}
