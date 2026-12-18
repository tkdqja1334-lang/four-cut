// QR로 올린 사진 중 1시간이 지난 것을 지우는 함수 (5분마다 자동 실행)
import { createClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'photos';
const MAX_AGE_MS = 60 * 60 * 1000;

Deno.serve(async () => {
  // 관리자 키 (예전 방식 service_role 또는 새 방식 secret 키)
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!key) {
    try {
      const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
      key = keys.default ?? Object.values(keys)[0] ?? '';
    } catch { /* 없음 */ }
  }
  const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', key);
  const cutoff = Date.now() - MAX_AGE_MS;
  const old: string[] = [];

  async function scan(folder: string) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.storage.from(BUCKET).list(folder, { limit: 1000, offset });
      if (error) throw error;
      for (const f of data ?? []) {
        const path = folder ? `${folder}/${f.name}` : f.name;
        if (!f.id) await scan(path); // 폴더
        else if (new Date(f.created_at).getTime() < cutoff) old.push(path);
      }
      if (!data || data.length < 1000) break;
    }
  }

  try {
    await scan('');
    for (let i = 0; i < old.length; i += 100) {
      const { error } = await sb.storage.from(BUCKET).remove(old.slice(i, i + 100));
      if (error) throw error;
    }
    return Response.json({ deleted: old.length });
  } catch (e) {
    return Response.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
});
