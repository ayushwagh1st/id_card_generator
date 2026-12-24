BEGIN;

-- The public health check selects models.id explicitly and returns only a status.
GRANT SELECT (id) ON public.models TO anon;
CREATE POLICY "Anonymous health checks read model identifiers" ON public.models FOR SELECT TO anon
  USING (true);

COMMIT;
