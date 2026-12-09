create table if not exists revoked_tokens (
    jti text primary key,
    expires_at timestamptz not null,
    revoked_at timestamptz not null default now()
);

create index if not exists revoked_tokens_expiration_idx on revoked_tokens(expires_at);
