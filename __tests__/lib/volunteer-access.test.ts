// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'

it('protects birth dates while preserving scoped registration and staff badge verification', async () => {
  const db = new PGlite()
  const headId = '00000000-0000-4000-8000-000000000001'
  const ownModelId = '00000000-0000-4000-8000-000000000002'
  const otherModelId = '00000000-0000-4000-8000-000000000003'

  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      GRANT USAGE ON SCHEMA auth TO authenticated;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql
        AS 'SELECT current_setting(''request.jwt.claims'', true)::jsonb';
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql
        AS 'SELECT (auth.jwt()->>''sub'')::uuid';
      CREATE TABLE public.models (id uuid PRIMARY KEY, head_id uuid, name text);
      CREATE TABLE public.volunteers (
        id text PRIMARY KEY, full_name text, snk_id text, photo_url text, branch text,
        designation text, role text, status text, mobile_number text, model_id uuid REFERENCES public.models
      );
      GRANT ALL ON public.volunteers, public.models TO anon, authenticated;
      ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Public volunteer access" ON public.volunteers FOR ALL TO PUBLIC USING (true);
      ALTER TABLE public.models ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Public model access" ON public.models FOR ALL TO PUBLIC USING (true);
      INSERT INTO public.models VALUES ('${ownModelId}', '${headId}', 'Own'), ('${otherModelId}', NULL, 'Other');
      INSERT INTO public.volunteers (id, full_name, model_id, status)
        VALUES ('own-approved', 'Approved volunteer', '${ownModelId}', 'Approved'),
               ('other', 'Other volunteer', '${otherModelId}', 'Pending');
    `)
    await db.exec(readFileSync('supabase/migrations/20261223195105_add_volunteer_birth_date_and_languages.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/20261224063531_preserve_public_health_check.sql', 'utf8'))

    await db.exec('SET ROLE anon')
    await expect(db.query('SELECT id FROM public.models ORDER BY id LIMIT 1')).resolves.toMatchObject({ rows: [{ id: ownModelId }] })
    await expect(db.query('SELECT head_id FROM public.models')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query("UPDATE public.models SET name = 'changed'")).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('SELECT date_of_birth FROM public.volunteers')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query("SELECT public.verify_volunteer('own-approved')")).rejects.toMatchObject({ code: '42501' })

    await db.exec('SET ROLE authenticated')
    const claims = (role: string) => db.query("SELECT set_config('request.jwt.claims', $1, false)", [
      JSON.stringify({ sub: headId, app_metadata: { role }, user_metadata: { role: 'SUPER_ADMIN' } }),
    ])
    await claims('MODEL_HEAD')
    expect((await db.query('SELECT id FROM public.volunteers')).rows).toEqual([{ id: 'own-approved' }])
    await expect(db.query('UPDATE public.models SET head_id = $1 WHERE id = $2 RETURNING id', [headId, otherModelId]))
      .resolves.toMatchObject({ rows: [] })
    await expect(db.query("UPDATE public.volunteers SET date_of_birth = '2000-01-01' WHERE id = 'own-approved' RETURNING id"))
      .resolves.toMatchObject({ rows: [] })
    await expect(db.query("INSERT INTO public.volunteers (id, model_id, status) VALUES ('outside', $1, 'Pending')", [otherModelId]))
      .rejects.toMatchObject({ code: '42501' })
    await db.query(`
      INSERT INTO public.volunteers (id, model_id, status, date_of_birth, languages_spoken)
      VALUES ('own-new', $1, 'Pending', '2000-02-29', ARRAY['Hindi', 'Marathi'])
    `, [ownModelId])
    await db.query("UPDATE public.volunteers SET languages_spoken = ARRAY['Hindi', 'English'] WHERE id = 'own-new'")
    await expect(db.query("SELECT date_of_birth::text, languages_spoken FROM public.volunteers WHERE id = 'own-new'"))
      .resolves.toMatchObject({ rows: [{ date_of_birth: '2000-02-29', languages_spoken: ['Hindi', 'English'] }] })

    await claims('LECTURER')
    expect((await db.query('SELECT id FROM public.volunteers')).rows).toEqual([])
    const { rows } = await db.query<{ badge: Record<string, unknown> }>("SELECT public.verify_volunteer('own-new') AS badge")
    expect(rows[0].badge).toHaveProperty('id', 'own-new')
    expect(rows[0].badge).not.toHaveProperty('date_of_birth')
    expect(rows[0].badge).not.toHaveProperty('languages_spoken')

    await claims('UNASSIGNED')
    expect((await db.query('SELECT id FROM public.volunteers')).rows).toEqual([])
    await expect(db.query("SELECT public.verify_volunteer('own-new') AS badge"))
      .resolves.toMatchObject({ rows: [{ badge: null }] })

    await claims('SUPER_ADMIN')
    expect((await db.query('SELECT id FROM public.volunteers ORDER BY id')).rows)
      .toEqual([{ id: 'other' }, { id: 'own-approved' }, { id: 'own-new' }])
  } finally {
    await db.close()
  }
})
