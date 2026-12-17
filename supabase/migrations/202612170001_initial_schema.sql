-- Amigo Secreto - Initial PostgreSQL / Supabase Schema
-- Enforces strict referential integrity, draw invariants, idempotency, and RLS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Events table
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  organizer_name text NOT NULL CHECK (char_length(trim(organizer_name)) BETWEEN 2 AND 100),
  event_date date NULL,
  event_time text NULL CHECK (event_time IS NULL OR event_time ~ '^\d{2}:\d{2}$'),
  location text NULL CHECK (location IS NULL OR char_length(location) <= 200),
  min_gift_value numeric(10, 2) NULL CHECK (min_gift_value IS NULL OR min_gift_value >= 0),
  max_gift_value numeric(10, 2) NULL CHECK (max_gift_value IS NULL OR max_gift_value >= 0),
  custom_message text NULL CHECK (custom_message IS NULL OR char_length(custom_message) <= 500),
  theme text NOT NULL DEFAULT 'natal' CHECK (theme IN ('natal', 'familia', 'amigos', 'empresa', 'escola', 'ano_novo', 'personalizado')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'drawn', 'cancelled')),
  management_token_hash text NOT NULL UNIQUE,
  draw_idempotency_key text NULL,
  drawn_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
  CONSTRAINT events_gift_value_range CHECK (
    min_gift_value IS NULL OR max_gift_value IS NULL OR max_gift_value >= min_gift_value
  )
);

CREATE INDEX IF NOT EXISTS idx_events_status ON public.events (status);
CREATE INDEX IF NOT EXISTS idx_events_expires_at ON public.events (expires_at);

-- 2. Participants table
CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  phone text NOT NULL CHECK (phone ~ '^\+[1-9]\d{6,14}$'),
  whatsapp_consent_at timestamptz NOT NULL,
  reveal_token_hash text NOT NULL UNIQUE,
  reveal_token_encrypted text NULL,
  is_organizer boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participants_unique_phone_per_event UNIQUE (event_id, phone),
  CONSTRAINT participants_id_event_unique UNIQUE (id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_participants_event_id ON public.participants (event_id);

-- 3. Draw results table
CREATE TABLE IF NOT EXISTS public.draw_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL,
  drawn_participant_id uuid NOT NULL,
  revealed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT draw_results_no_self_draw CHECK (participant_id <> drawn_participant_id),
  CONSTRAINT draw_results_unique_giver_per_event UNIQUE (event_id, participant_id),
  CONSTRAINT draw_results_unique_receiver_per_event UNIQUE (event_id, drawn_participant_id),
  CONSTRAINT draw_results_giver_fk FOREIGN KEY (participant_id, event_id)
    REFERENCES public.participants(id, event_id) ON DELETE CASCADE,
  CONSTRAINT draw_results_receiver_fk FOREIGN KEY (drawn_participant_id, event_id)
    REFERENCES public.participants(id, event_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_draw_results_event_id ON public.draw_results (event_id);

-- 4. Draw restrictions table
CREATE TABLE IF NOT EXISTS public.draw_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL,
  restricted_participant_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT draw_restrictions_no_self CHECK (participant_id <> restricted_participant_id),
  CONSTRAINT draw_restrictions_unique_pair UNIQUE (event_id, participant_id, restricted_participant_id),
  CONSTRAINT draw_restrictions_giver_fk FOREIGN KEY (participant_id, event_id)
    REFERENCES public.participants(id, event_id) ON DELETE CASCADE,
  CONSTRAINT draw_restrictions_restricted_fk FOREIGN KEY (restricted_participant_id, event_id)
    REFERENCES public.participants(id, event_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_draw_restrictions_event_id ON public.draw_restrictions (event_id);

-- 5. Message logs table
CREATE TABLE IF NOT EXISTS public.message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL,
  provider_message_id text NULL UNIQUE,
  idempotency_key text NOT NULL UNIQUE,
  channel text NOT NULL DEFAULT 'whatsapp_cloud' CHECK (channel IN ('whatsapp_cloud', 'manual_wa_me', 'mock')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'queued', 'sent', 'delivered', 'read', 'failed', 'manual_pending', 'manual_sent')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  error_code text NULL,
  error_message text NULL,
  sent_at timestamptz NULL,
  delivered_at timestamptz NULL,
  read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_logs_participant_fk FOREIGN KEY (participant_id, event_id)
    REFERENCES public.participants(id, event_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_message_logs_event_id ON public.message_logs (event_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_participant_id ON public.message_logs (participant_id);
CREATE INDEX IF NOT EXISTS idx_message_logs_status ON public.message_logs (status);

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_participants_updated_at ON public.participants;
CREATE TRIGGER trg_participants_updated_at
  BEFORE UPDATE ON public.participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_message_logs_updated_at ON public.message_logs;
CREATE TRIGGER trg_message_logs_updated_at
  BEFORE UPDATE ON public.message_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Transactional draw execution RPC with row-level lock and idempotency
CREATE OR REPLACE FUNCTION public.execute_secret_santa_draw(
  p_event_id uuid,
  p_idempotency_key text,
  p_pairs jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events%ROWTYPE;
  v_participant_count integer;
  v_pair_count integer;
  v_pair jsonb;
  v_giver uuid;
  v_receiver uuid;
BEGIN
  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF v_event.expires_at <= now() THEN
    RAISE EXCEPTION 'EVENT_EXPIRED';
  END IF;

  IF v_event.status = 'cancelled' THEN
    RAISE EXCEPTION 'EVENT_CANCELLED';
  END IF;

  IF v_event.status = 'drawn' THEN
    IF v_event.draw_idempotency_key IS NOT NULL AND v_event.draw_idempotency_key = p_idempotency_key THEN
      RETURN jsonb_build_object('status', 'already_drawn_idempotent', 'drawn_at', v_event.drawn_at);
    END IF;
    RAISE EXCEPTION 'EVENT_ALREADY_DRAWN';
  END IF;

  SELECT count(*) INTO v_participant_count
  FROM public.participants
  WHERE event_id = p_event_id;

  IF v_participant_count < 3 THEN
    RAISE EXCEPTION 'MINIMUM_PARTICIPANTS_REQUIRED';
  END IF;

  v_pair_count := jsonb_array_length(p_pairs);
  IF v_pair_count IS DISTINCT FROM v_participant_count THEN
    RAISE EXCEPTION 'INVALID_PAIR_COUNT';
  END IF;

  FOR v_pair IN SELECT * FROM jsonb_array_elements(p_pairs)
  LOOP
    v_giver := (v_pair->>'participant_id')::uuid;
    v_receiver := (v_pair->>'drawn_participant_id')::uuid;

    IF EXISTS (
      SELECT 1 FROM public.draw_restrictions
      WHERE event_id = p_event_id
        AND participant_id = v_giver
        AND restricted_participant_id = v_receiver
    ) THEN
      RAISE EXCEPTION 'RESTRICTION_VIOLATED';
    END IF;

    INSERT INTO public.draw_results (event_id, participant_id, drawn_participant_id)
    VALUES (p_event_id, v_giver, v_receiver);
  END LOOP;

  -- Final verification: every participant has exactly 1 giver and 1 receiver role
  IF (SELECT count(*) FROM public.draw_results WHERE event_id = p_event_id) <> v_participant_count THEN
    RAISE EXCEPTION 'INCOMPLETE_DRAW';
  END IF;

  UPDATE public.events
  SET status = 'drawn',
      drawn_at = now(),
      draw_idempotency_key = p_idempotency_key
  WHERE id = p_event_id;

  RETURN jsonb_build_object('status', 'drawn', 'drawn_at', now());
END;
$$;

-- Enable Row Level Security on all tables
-- No policies are granted to anon/authenticated; only service_role (backend) accesses tables.
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.events FROM anon, authenticated;
REVOKE ALL ON public.participants FROM anon, authenticated;
REVOKE ALL ON public.draw_results FROM anon, authenticated;
REVOKE ALL ON public.draw_restrictions FROM anon, authenticated;
REVOKE ALL ON public.message_logs FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.execute_secret_santa_draw(uuid, text, jsonb) FROM anon, authenticated;

-- Restrict public access to the draw execution function
REVOKE ALL ON FUNCTION public.execute_secret_santa_draw(uuid, text, jsonb)
FROM PUBLIC;

-- Grant explicit permissions to the backend
GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.events,
  public.participants,
  public.draw_results,
  public.draw_restrictions,
  public.message_logs
TO service_role;

GRANT EXECUTE ON FUNCTION
  public.execute_secret_santa_draw(uuid, text, jsonb)
TO service_role;