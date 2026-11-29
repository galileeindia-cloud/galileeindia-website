-- Run in the Supabase Dashboard SQL Editor for the galileeindia project
-- (ujulkvceebtfbezpymzr), BEFORE deploying the closing comments change.
-- Adds the optional comment an admin can enter when closing a prayer
-- request. Existing requests are unaffected (their comment is empty).

alter table member_prayer_requests
  add column if not exists closing_comment text;

-- Make the new column visible to the website straight away.
notify pgrst, 'reload schema';
