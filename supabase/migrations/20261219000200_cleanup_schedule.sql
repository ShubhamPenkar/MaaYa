create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('maaya-cleanup-anonymous-users', '30 21 * * *',
  $$select public.cleanup_anonymous_users()$$);
