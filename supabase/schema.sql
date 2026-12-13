-- 장미 표, 로그인 실패 기록, 사진 저장소. Supabase SQL Editor에서 한 번 실행한다.
create table if not exists public.roses (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  sort integer not null default 100,
  name text not null,
  latin text not null default '',
  kind text not null default '기타' check (kind in ('올드로즈', '유럽 장미', '기타')),
  tone text not null default '미정' check (tone in ('크림·체리', '빨강', '분홍', '주황·분홍', '노랑', '하양', '보라', '미정')),
  feature text not null default '',
  location text not null default '',
  source_name text not null default '',
  source_url text not null default '',
  photo_path text,
  visible boolean not null default false
);
create table if not exists public.admin_fails (
  id bigint generated always as identity primary key,
  who text not null,
  at timestamptz not null default now()
);
create index if not exists admin_fails_who_at on public.admin_fails (who, at);

-- 정책은 만들지 않는다: 브라우저(공개 키)로는 접근 불가, 서버(/api)만 접근
alter table public.roses enable row level security;
alter table public.admin_fails enable row level security;
revoke all on public.roses, public.admin_fails from anon, authenticated;
grant select, insert, update on public.roses to service_role;
grant select, insert on public.admin_fails to service_role;

-- 사진은 누구나 볼 수 있고, 올리기는 서버만 할 수 있다
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('roses', 'roses', true, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

insert into public.roses (sort, name, latin, kind, tone, feature, source_name, source_url, visible)
select * from (values
  (1, '노스탤지어', 'Nostalgie', '유럽 장미', '크림·체리', '크림빛 둥근 꽃송이에 체리색이 번져요. 독일 로젠 탄타우의 1995년 장미이고, 향은 가볍고 부드러워요.', '로젠 탄타우', 'https://www.rosen-tantau.com/en/nostalgie-525', true),
  (2, '안달루시엔', 'Andalusien', '유럽 장미', '빨강', '벨벳처럼 윤이 나는 짙은 붉은색 장미예요. 독일 코르데스가 만들었어요. 향은 없어서, 색으로 기억하게 되는 꽃이에요.', '아겔 로젠', 'https://www.agel-rosen.de/en/rose/1403-buy-andalusien/', true),
  (3, '로즈마리 하크니스', 'Rosemary Harkness', '유럽 장미', '주황·분홍', '주황과 분홍이 따뜻하게 섞인 겹꽃이에요. 꽃이 12cm까지 크게 피고 향이 아주 진해요.', '영국왕립원예협회', 'https://www.rhs.org.uk/plants/92685/rosa-rosemary-harkness-harrowbond-ht/details', true),
  (4, '톰톰', 'Tom Tom', '기타', '분홍', '진한 분홍 겹꽃이 송이송이 모여 피어요. 키가 75cm쯤으로 낮고, 여름부터 가을까지 되풀이해 꽃을 피워요.', '영국왕립원예협회', 'https://www.rhs.org.uk/plants/98491/rosa-tom-tom-f/details', true),
  (5, '신데렐라', '', '기타', '미정', '', '', '', false),
  (6, '리틀 썬', '', '기타', '미정', '', '', '', false)
) as s (sort, name, latin, kind, tone, feature, source_name, source_url, visible)
where not exists (select 1 from public.roses);

select (select count(*) from public.roses) as roses,
  (select bool_and(relrowsecurity) from pg_class where oid in ('public.roses'::regclass, 'public.admin_fails'::regclass)) as rls_on,
  (select count(*) from storage.buckets where id = 'roses') as bucket;
