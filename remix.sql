-- شغّل هذا الملف في Supabase > SQL Editor

alter table videos add column if not exists parent_id uuid references videos(id);
alter table videos add column if not exists remix_count int default 0;

create or replace function inc_remix(vid uuid) returns void as $$
  update videos set remix_count = remix_count + 1 where id = vid;
$$ language sql;
