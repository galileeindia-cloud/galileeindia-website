-- Run once in the Supabase SQL Editor (galileeindia project), BEFORE the
-- website update that allows any category name is deployed.
--
-- Quiz question categories were limited to BIBLE / CHRISTMAS. Now an admin
-- can use any name (up to 40 characters), e.g. "Psalms" or "Youth Quiz".
-- Existing questions are renamed to the friendlier "Bible" / "Christmas".

alter table quiz_questions drop constraint if exists quiz_questions_category_check;
alter table quiz_questions
  add constraint quiz_questions_category_check check (char_length(btrim(category)) between 1 and 40);

update quiz_questions set category = 'Bible' where category = 'BIBLE';
update quiz_questions set category = 'Christmas' where category = 'CHRISTMAS';

notify pgrst, 'reload schema';

-- Check: questions per category.
select category, count(*) from quiz_questions group by category order by category;
