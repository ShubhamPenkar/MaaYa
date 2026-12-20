-- Scheduled doses use translated names from the schedule. Custom doses
-- keep a stable item_code independent of their owner-entered display name.
alter table public.vaccination_records
  add column custom_label text,
  add constraint vaccination_records_custom_label_check
    check (
      custom_label is null or (
        char_length(custom_label) between 1 and 120
        and custom_label ~ '[^[:space:]]'
      )
    );

alter table public.vaccination_records
  add constraint vaccination_records_custom_label_matches
    check ((schedule_version = 'custom') = (custom_label is not null));
