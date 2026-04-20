create table if not exists decision_runs (
  id uuid default gen_random_uuid() primary key,
  created_at timestamptz default now(),
  action text not null,
  latest_message text not null,
  conversation_history text,
  signals jsonb,
  prompt text,
  raw_model_output text,
  decision text not null,
  rationale text,
  confidence float,
  failure_mode text,
  is_fallback boolean default false,
  processing_time_ms integer,
  scenario_id text
);

-- Index for browsing recent runs
create index if not exists decision_runs_created_at_idx on decision_runs (created_at desc);
