-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run 하세요.

-- 1) 사진 보관함(버킷) 만들기: 누구나 주소로 볼 수 있고, 사진 파일만 10MB까지
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- 2) 앱에서 사진을 '올리기만' 할 수 있게 허용 (지우기·덮어쓰기·목록 보기는 불가)
create policy "fourcut upload only"
on storage.objects for insert
to anon
with check (bucket_id = 'photos');

-- 3) 1시간 지난 사진 자동 삭제
--    먼저 supabase/functions/cleanup/index.ts 를 Edge Function 'cleanup' 으로 배포하고
--    (Verify JWT 끔: 1시간 지난 사진만 지우므로 누가 불러도 문제없음) 아래를 실행하세요.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('fourcut-cleanup', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://rtlavztyfbzizenqyffa.supabase.co/functions/v1/cleanup',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb)
$$);
