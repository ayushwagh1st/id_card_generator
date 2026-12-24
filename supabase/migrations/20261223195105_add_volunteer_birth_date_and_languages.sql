BEGIN;

-- Model assignments determine which volunteers a model head may access.
REVOKE ALL ON public.volunteers, public.models FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteers, public.models TO authenticated;
GRANT ALL ON public.volunteers, public.models TO service_role;

ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.models ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE existing record;
BEGIN
  FOR existing IN SELECT tablename, policyname FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename IN ('volunteers', 'models')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', existing.policyname, existing.tablename);
  END LOOP;
END $$;

CREATE POLICY "Event staff read models" ON public.models FOR SELECT TO authenticated
  USING (auth.jwt()->'app_metadata'->>'role' IN ('SUPER_ADMIN', 'MODEL_HEAD', 'LECTURER'));
CREATE POLICY "Administrators manage models" ON public.models FOR ALL TO authenticated
  USING (auth.jwt()->'app_metadata'->>'role' = 'SUPER_ADMIN')
  WITH CHECK (auth.jwt()->'app_metadata'->>'role' = 'SUPER_ADMIN');

CREATE POLICY "Administrators manage volunteers" ON public.volunteers FOR ALL TO authenticated
  USING (auth.jwt()->'app_metadata'->>'role' = 'SUPER_ADMIN')
  WITH CHECK (auth.jwt()->'app_metadata'->>'role' = 'SUPER_ADMIN');
CREATE POLICY "Model heads read assigned volunteers" ON public.volunteers FOR SELECT TO authenticated
  USING (
    auth.jwt()->'app_metadata'->>'role' = 'MODEL_HEAD'
    AND model_id IN (SELECT id FROM public.models WHERE head_id = auth.uid())
  );
CREATE POLICY "Model heads register assigned volunteers" ON public.volunteers FOR INSERT TO authenticated
  WITH CHECK (
    auth.jwt()->'app_metadata'->>'role' = 'MODEL_HEAD' AND status = 'Pending'
    AND model_id IN (SELECT id FROM public.models WHERE head_id = auth.uid())
  );
CREATE POLICY "Model heads update assigned volunteers before approval" ON public.volunteers FOR UPDATE TO authenticated
  USING (
    auth.jwt()->'app_metadata'->>'role' = 'MODEL_HEAD' AND status IS DISTINCT FROM 'Approved'
    AND model_id IN (SELECT id FROM public.models WHERE head_id = auth.uid())
  )
  WITH CHECK (
    auth.jwt()->'app_metadata'->>'role' = 'MODEL_HEAD' AND status IS DISTINCT FROM 'Approved'
    AND model_id IN (SELECT id FROM public.models WHERE head_id = auth.uid())
  );

-- Badge verification serves a fixed projection to authenticated event staff.
CREATE OR REPLACE FUNCTION public.verify_volunteer(v_id text)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT json_build_object(
    'id', v.id, 'full_name', v.full_name, 'snk_id', v.snk_id,
    'status', v.status, 'photo_url', v.photo_url, 'branch', v.branch,
    'designation', v.designation, 'role', v.role, 'mobile_number', v.mobile_number,
    'models', json_build_object('name', m.name)
  )
  FROM public.volunteers v
  LEFT JOIN public.models m ON v.model_id = m.id
  WHERE auth.jwt()->'app_metadata'->>'role' IN ('SUPER_ADMIN', 'MODEL_HEAD', 'LECTURER')
    AND (v.id = v_id OR v.snk_id = v_id);
$$;
REVOKE EXECUTE ON FUNCTION public.verify_volunteer(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_volunteer(text) TO authenticated;

ALTER TABLE public.volunteers
  ADD COLUMN date_of_birth date,
  ADD COLUMN languages_spoken text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT volunteers_birth_date_range
    CHECK (date_of_birth BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  ADD CONSTRAINT volunteers_languages_spoken_choices
    CHECK (languages_spoken <@ ARRAY['Hindi', 'Marathi', 'English']::text[]);

COMMIT;
