-- مختبر المصنع — يطبّق على مشروع rays-quality (tjfgoymcjwatlcwovlhf)
-- أكواد ثابتة للمحاصيل + اللون المعتمد لكل كود + سجل الباتشات + طلب خصم الستوك (ينتظر تأكيد صالح في الخزنة)
-- المفتاح المشترك مع الخزنة: Vault باسم khazna_team_secret (موجود من تنبيه الشكاوى) — ما ينكتب هنا

-- ===== 1) كود ثابت لكل محصول في الستوك =====
alter table public.stock_items add column if not exists code text;
with s as (select id, row_number() over (order by sort nulls last, name) rn from public.stock_items where code is null)
update public.stock_items t set code = 'R-' || lpad(s.rn::text, 2, '0') from s where t.id = s.id;
create unique index if not exists stock_items_code_uq on public.stock_items (upper(code));

-- أي محصول جديد ينضاف للستوك ياخذ الكود اللي بعده تلقائيًا
create or replace function public.stock_items_autocode() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if new.code is null or btrim(new.code) = '' then
    select coalesce(max((regexp_match(code, '^R-(\d+)$'))[1]::int), 0) + 1 into n from public.stock_items;
    new.code := 'R-' || lpad(n::text, 2, '0');
  end if;
  new.code := upper(btrim(new.code));
  return new;
end $$;
drop trigger if exists stock_items_autocode on public.stock_items;
create trigger stock_items_autocode before insert or update of code on public.stock_items
for each row execute function public.stock_items_autocode();

-- ===== 2) الصلاحية: صالح (admin) + اللي عندهم factory =====
update public.employees set permissions = array_append(permissions, 'factory')
where id in ('6b36dfab-e9b1-4162-9176-37037d7de479',  -- MokaBahaa
             '93f0635a-11b9-45b2-a5bc-fbc0d3b7e4db',  -- Fahmi
             'aa11182b-a82c-4282-9370-faaceecdbbd2',  -- Ahmed
             '34b8923c-5167-4b50-860f-227b7117efab')  -- Naufal Tam
  and not ('factory' = any(permissions));

create or replace function public.can_factory() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_perm('factory');   -- has_perm يرجع true للأدمن (صالح)
$$;
grant execute on function public.can_factory() to authenticated;

-- ===== 3) اللون المعتمد لكل محصول (صالح يدخله) =====
create table if not exists public.roast_targets (
  stock_item_id uuid primary key references public.stock_items(id) on delete cascade,
  color       numeric not null,
  tol         numeric not null check (tol > 0),
  note        text,
  updated_at  timestamptz not null default now(),
  updated_by_name text
);
alter table public.roast_targets enable row level security;
drop policy if exists "targets read" on public.roast_targets;
create policy "targets read" on public.roast_targets for select to authenticated using (public.can_factory());
drop policy if exists "targets write" on public.roast_targets;
create policy "targets write" on public.roast_targets for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ===== 4) سجل الباتشات =====
create table if not exists public.roast_batches (
  id            uuid primary key default gen_random_uuid(),
  batch_no      text not null,
  stock_item_id uuid not null references public.stock_items(id),
  code          text not null,
  crop_name     text not null,
  color         numeric not null,
  target_color  numeric not null,
  target_tol    numeric not null,
  weight_kg     numeric not null check (weight_kg > 0 and weight_kg <= 1000),
  result        text not null check (result in ('pass','near','far')),
  note          text,
  created_by_id   text default public.current_employee(),
  created_by_name text,
  created_at    timestamptz not null default now(),
  deduction     text check (deduction in ('pending','confirmed','rejected','insufficient')),
  kg_before     numeric,
  kg_after      numeric,
  decided_at    timestamptz
);
create index if not exists roast_batches_created on public.roast_batches (created_at desc);
alter table public.roast_batches enable row level security;
drop policy if exists "batches read" on public.roast_batches;
create policy "batches read" on public.roast_batches for select to authenticated using (public.can_factory());
drop policy if exists "batches add" on public.roast_batches;
create policy "batches add" on public.roast_batches for insert to authenticated with check (public.can_factory());
-- ما فيه تعديل ولا حذف من التطبيق؛ الخصم يصير من factory_decide بس

-- النتيجة تنحسب في القاعدة (ما نثق بالجوال): داخل السماحية = معتمد
create or replace function public.roast_batches_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.roast_targets; s public.stock_items; z numeric;
begin
  select * into s from public.stock_items where id = new.stock_item_id;
  if s.id is null then raise exception 'المحصول غير موجود'; end if;
  select * into t from public.roast_targets where stock_item_id = new.stock_item_id;
  if t.stock_item_id is null then raise exception 'ما فيه لون معتمد لهالمحصول'; end if;
  new.code := s.code; new.crop_name := s.name;
  new.target_color := t.color; new.target_tol := t.tol;
  new.batch_no := btrim(new.batch_no);
  new.created_by_id := public.current_employee();
  select full_name into new.created_by_name from public.employees where id = new.created_by_id;
  z := abs(new.color - t.color) / t.tol;
  new.result := case when z <= 1 then 'pass' else 'far' end;  -- معتمد أو غير معتمد بس
  new.deduction := case when new.result = 'pass' then 'pending' else null end;
  new.kg_before := null; new.kg_after := null; new.decided_at := null;
  return new;
end $$;
drop trigger if exists roast_batches_fill on public.roast_batches;
create trigger roast_batches_fill before insert on public.roast_batches
for each row execute function public.roast_batches_fill();

-- ===== 5) باتش معتمد → فهد يرسل طلب خصم لبريد الفريق في الخزنة =====
create or replace function public.notify_khazna_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare sec text; kg numeric;
begin
  if new.result <> 'pass' then return new; end if;
  select decrypted_secret into sec from vault.decrypted_secrets where name = 'khazna_team_secret' limit 1;
  if sec is null then return new; end if;
  select s.kg into kg from public.stock_items s where s.id = new.stock_item_id;
  perform net.http_post(
    url := 'https://lpsifrdiangpfcwhjeim.supabase.co/functions/v1/khazna-team',
    body := jsonb_build_object('action','stock_request','batch_id',new.id,'batch_no',new.batch_no,'code',new.code,
              'crop',new.crop_name,'weight_kg',new.weight_kg,'kg_now',kg,'color',new.color,'by',new.created_by_name),
    headers := jsonb_build_object('Content-Type','application/json','x-team-secret',sec)
  );
  return new;
exception when others then
  return new; -- تسجيل الباتش ما يوقف أبد
end $$;
revoke all on function public.notify_khazna_stock() from public, anon, authenticated;
drop trigger if exists roast_batches_khazna on public.roast_batches;
create trigger roast_batches_khazna after insert on public.roast_batches
for each row execute function public.notify_khazna_stock();

-- ===== 6) قرار صالح (تستدعيه الخزنة بالمفتاح المشترك) =====
create or replace function public.factory_decide(p_batch uuid, p_decision text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare sec text; b public.roast_batches; s public.stock_items;
begin
  select decrypted_secret into sec from vault.decrypted_secrets where name = 'khazna_team_secret' limit 1;
  if sec is null or p_secret is distinct from sec then return jsonb_build_object('error','forbidden'); end if;
  select * into b from public.roast_batches where id = p_batch for update;
  if b.id is null then return jsonb_build_object('error','not_found'); end if;
  if b.deduction is distinct from 'pending' then
    return jsonb_build_object('error','already','deduction',b.deduction,'kg_after',b.kg_after);
  end if;
  if p_decision = 'reject' then
    update public.roast_batches set deduction = 'rejected', decided_at = now() where id = b.id;
    return jsonb_build_object('ok',true,'deduction','rejected');
  end if;
  if p_decision <> 'confirm' then return jsonb_build_object('error','bad_decision'); end if;
  select * into s from public.stock_items where id = b.stock_item_id for update;
  if s.kg is null or s.kg < b.weight_kg then
    update public.roast_batches set deduction = 'insufficient', kg_before = s.kg, decided_at = now() where id = b.id;
    return jsonb_build_object('ok',false,'deduction','insufficient','kg_now',s.kg);
  end if;
  update public.stock_items set kg = s.kg - b.weight_kg, as_of = (now() at time zone 'Asia/Riyadh')::date,
         updated_at = now(), updated_by_name = 'فهد · بتأكيد صالح (باتش ' || b.batch_no || ')'
   where id = s.id;
  update public.roast_batches set deduction = 'confirmed', kg_before = s.kg, kg_after = s.kg - b.weight_kg, decided_at = now()
   where id = b.id;
  return jsonb_build_object('ok',true,'deduction','confirmed','kg_before',s.kg,'kg_after',s.kg - b.weight_kg);
end $$;
revoke all on function public.factory_decide(uuid, text, text) from public, authenticated;
grant execute on function public.factory_decide(uuid, text, text) to anon;  -- محمية بالمفتاح المشترك
