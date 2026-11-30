-- الخزنة — فهد (أمين الجرد) تحت راكان + رسائل البريد اللي تحتاج قرار (تأكيد/رفض خصم الستوك)
-- يطبّق على مشروع khazna (lpsifrdiangpfcwhjeim)

alter table public.team_mail add column if not exists kind    text;     -- null = رسالة عادية، 'stock' = طلب خصم
alter table public.team_mail add column if not exists payload jsonb;
alter table public.team_mail add column if not exists action_status text
  check (action_status in ('pending','confirmed','rejected','insufficient','error'));
create unique index if not exists team_mail_stock_batch on public.team_mail ((payload->>'batch_id')) where kind = 'stock';

insert into public.team_members (id,n,t,d,dept,boss,lead,paused_until,duty,cadence,tasks,ref,rule,ord) values
('fahd','فهد','أمين الجرد','يجهّز خصم كل باتش معتمد من الستوك',null,'rakan',false,null,
 'مع كل باتش معتمد في مختبر المصنع يرسل لصالح طلب خصم من الستوك','on_demand',
 array['يرصد كل باتش لونه معتمد في مختبر المصنع','يجهّز خصم وزن الباتش من الستوك اليومي','ما يحدّث الستوك إلا بعد تأكيد صالح','إذا الكمية ما تكفي يرفض الخصم وينبّه صالح']::text[],
 'تطبيق ريز (الستوك + مختبر المصنع)','ما ينخصم شي من الستوك بدون تأكيد صالح',10)
on conflict (id) do nothing;
insert into public.team_status (member_id, working) values ('fahd', false) on conflict (member_id) do nothing;
