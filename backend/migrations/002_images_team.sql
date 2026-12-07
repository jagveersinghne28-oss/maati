-- Image references become text: "3060" (studio photo), "f12" (Figma lifestyle photo) or "u:<uuid>" (admin upload in Supabase Storage).
alter table products alter column images drop default;
alter table products alter column images type text[] using images::text[];
alter table products alter column images set default '{}';
alter table categories alter column cover_image type text using cover_image::text;
alter table categories add column if not exists cover_image_2 text;
alter table workshops alter column image type text using image::text;
alter table order_items alter column image type text using image::text;

create table if not exists team_members (
  id serial primary key,
  name text not null,
  role text,
  bio text,
  photo text,
  sort int default 0
);
alter table team_members enable row level security;
