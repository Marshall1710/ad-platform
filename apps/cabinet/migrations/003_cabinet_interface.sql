alter table "user" add column first_name text;
alter table "user" add column last_name text;
alter table "user" add column user_id bigint;
create unique index user_user_id_key on "user" (user_id);

create sequence user_public_id_seq as bigint start with 1;

create function assign_user_public_id() returns trigger
language plpgsql
as $$
begin
  if new.user_id is null then
    new.user_id := nextval('user_public_id_seq');
  end if;
  return new;
end;
$$;

create trigger user_public_id_before_insert
before insert on "user"
for each row execute function assign_user_public_id();

alter table campaign add column name text;
alter table campaign add column public_id bigint;
create unique index campaign_public_id_key on campaign (public_id);

create sequence campaign_public_id_seq as bigint start with 1;

create function assign_campaign_public_id() returns trigger
language plpgsql
as $$
begin
  if new.public_id is null then
    new.public_id := nextval('campaign_public_id_seq');
  end if;
  return new;
end;
$$;

create trigger campaign_public_id_before_insert
before insert on campaign
for each row execute function assign_campaign_public_id();

create table advertiser_balance (
  user_id text primary key references "user" (id),
  balance_cents bigint not null default 0,
  constraint advertiser_balance_nonnegative check (balance_cents >= 0)
);

create table balance_credit (
  credit_id bigint generated always as identity primary key,
  recipient_id text not null references "user" (id),
  admin_id text not null references "user" (id),
  amount_cents bigint not null,
  created_at timestamptz not null default now(),
  constraint balance_credit_positive check (amount_cents > 0)
);

create table demo_banner (
  banner_key text primary key,
  image bytea not null,
  content_type text not null,
  constraint demo_banner_type_check check (content_type in ('image/jpeg', 'image/png'))
);
