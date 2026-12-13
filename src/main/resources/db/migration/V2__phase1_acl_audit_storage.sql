alter table documents add column content_type varchar(160);
alter table documents add column file_size bigint not null default 0;
alter table documents add column storage_key varchar(300);
create table document_acl (
 id uuid primary key, document_id uuid not null references documents(id) on delete cascade,
 subject varchar(180) not null, permission varchar(20) not null, granted_by varchar(180),
 created_at timestamptz not null, constraint uq_acl unique(document_id,subject));
create index idx_acl_subject on document_acl(subject);
create table audit_log (
 id uuid primary key, actor varchar(180) not null, action varchar(60) not null,
 detail varchar(500), created_at timestamptz not null);
create index idx_audit_created on audit_log(created_at desc);
create table stored_files (
 id uuid primary key, storage_key varchar(300) not null unique,
 nonce bytea not null check(octet_length(nonce)=12), ciphertext bytea not null);
