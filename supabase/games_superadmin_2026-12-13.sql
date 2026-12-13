-- Run once in the Supabase SQL Editor (galileeindia project).
--
-- 1. Access level 3 = Superadmin: everything an Admin can do, plus host the
--    live Christmas / Bible quiz, plus grant or remove Superadmin.
-- 2. Tables for the live quiz at galileeindia.com/games.
-- 3. 40 starter questions (edit them at /admin/games/questions).

-- ---------- 1. Superadmin ----------

alter table members
  drop constraint if exists members_access_level_check;
alter table members
  add constraint members_access_level_check check (access_level in (0, 1, 2, 3));

-- Make the first Superadmin. Admins can't change their own access on the
-- site, so this one has to be done here. Put in the phone number of an
-- existing admin (they keep their current password).
update members
set access_level = 3
where phone = 'YOUR-PHONE-NUMBER'
  and access_level in (1, 2)
  and password_hash is not null;

-- ---------- 2. Quiz tables ----------
-- Only the website's server (service role) reads or writes these, so RLS is
-- on with no policies: the public anon key can't touch them.

create table if not exists quiz_questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('BIBLE', 'CHRISTMAS')),
  question text not null check (char_length(question) between 5 and 300),
  options text[] not null check (array_length(options, 1) = 4),
  correct smallint not null check (correct between 0 and 3),
  reference text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists quiz_questions_question_key on quiz_questions (lower(question));

-- A game keeps its own copy of its questions (options already shuffled), so
-- editing or deleting a bank question never changes a game that was played.
create table if not exists quiz_games (
  id uuid primary key default gen_random_uuid(),
  join_code text not null,
  title text not null,
  questions jsonb not null,
  seconds_per_question smallint not null default 15 check (seconds_per_question between 5 and 60),
  status text not null default 'lobby' check (status in ('lobby', 'live', 'finished')),
  current_index integer not null default -1,
  question_started_at timestamptz,
  host_uuid uuid references members (member_uuid) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
-- A code is only reused once the earlier game with it has finished.
create unique index if not exists quiz_games_open_code on quiz_games (join_code) where status <> 'finished';

create table if not exists quiz_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references quiz_games (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  token text not null,
  joined_at timestamptz not null default now()
);
create unique index if not exists quiz_players_name_key on quiz_players (game_id, lower(name));

create table if not exists quiz_answers (
  player_id uuid not null references quiz_players (id) on delete cascade,
  question_index integer not null,
  game_id uuid not null references quiz_games (id) on delete cascade,
  choice smallint not null check (choice between 0 and 3),
  correct boolean not null,
  points integer not null,
  answer_ms integer not null,
  answered_at timestamptz not null default now(),
  primary key (player_id, question_index)
);
create index if not exists quiz_answers_game on quiz_answers (game_id);

alter table quiz_questions enable row level security;
alter table quiz_games enable row level security;
alter table quiz_players enable row level security;
alter table quiz_answers enable row level security;

-- ---------- 3. Starter questions ----------
-- The right answer is listed first; the game shuffles the options.

insert into quiz_questions (category, question, options, correct, reference) values
  ('CHRISTMAS', 'In which town was Jesus born?', array['Bethlehem', 'Nazareth', 'Jerusalem', 'Capernaum'], 0, 'Luke 2:4-7'),
  ('CHRISTMAS', 'Which Roman emperor ordered the census at the time Jesus was born?', array['Caesar Augustus', 'Nero', 'Tiberius', 'Julius Caesar'], 0, 'Luke 2:1'),
  ('CHRISTMAS', 'Where did Mary lay baby Jesus after He was born?', array['In a manger', 'In a cradle', 'In a basket', 'In a boat'], 0, 'Luke 2:7'),
  ('CHRISTMAS', 'Which angel brought Mary the news that she would have a son?', array['Gabriel', 'Michael', 'Raphael', 'Uriel'], 0, 'Luke 1:26-31'),
  ('CHRISTMAS', 'Which name of Jesus means "God with us"?', array['Immanuel', 'Hosanna', 'Maranatha', 'Hallelujah'], 0, 'Matthew 1:23'),
  ('CHRISTMAS', 'Who first heard from the angels that the Saviour was born?', array['Shepherds', 'Wise men', 'Priests', 'Fishermen'], 0, 'Luke 2:8-11'),
  ('CHRISTMAS', 'What led the wise men to Jesus?', array['A star', 'An angel', 'A cloud', 'A prophet'], 0, 'Matthew 2:9'),
  ('CHRISTMAS', 'Which gifts did the wise men bring?', array['Gold, frankincense and myrrh', 'Silver, oil and bread', 'Gold, silver and jewels', 'Spices, wine and cloth'], 0, 'Matthew 2:11'),
  ('CHRISTMAS', 'Which king tried to kill the baby Jesus?', array['Herod', 'Pharaoh', 'Saul', 'Nebuchadnezzar'], 0, 'Matthew 2:16'),
  ('CHRISTMAS', 'Where did Joseph take Mary and Jesus to escape from Herod?', array['Egypt', 'Babylon', 'Rome', 'Galilee'], 0, 'Matthew 2:13-14'),
  ('CHRISTMAS', 'Which relative of Mary became the mother of John the Baptist?', array['Elizabeth', 'Anna', 'Martha', 'Salome'], 0, 'Luke 1:36'),
  ('CHRISTMAS', 'What happened to Zechariah when he doubted the angel''s message?', array['He could not speak', 'He became blind', 'He fell asleep', 'He lost his hearing'], 0, 'Luke 1:20'),
  ('CHRISTMAS', 'In which town did Mary and Joseph live before they went to Bethlehem?', array['Nazareth', 'Bethany', 'Jericho', 'Cana'], 0, 'Luke 2:4'),
  ('CHRISTMAS', 'Which old man held baby Jesus in the temple and praised God?', array['Simeon', 'Zechariah', 'Eli', 'Nicodemus'], 0, 'Luke 2:25-28'),
  ('CHRISTMAS', 'Which prophetess spoke about Jesus in the temple?', array['Anna', 'Deborah', 'Miriam', 'Huldah'], 0, 'Luke 2:36-38'),
  ('CHRISTMAS', 'Joseph belonged to the house and family line of which king?', array['David', 'Solomon', 'Saul', 'Hezekiah'], 0, 'Luke 2:4'),
  ('CHRISTMAS', 'Which prophet foretold that the ruler of Israel would come from Bethlehem?', array['Micah', 'Isaiah', 'Jeremiah', 'Malachi'], 0, 'Micah 5:2'),
  ('CHRISTMAS', 'What did the angels praise God with?', array['"Glory to God in the highest"', '"Holy, holy, holy"', '"Hosanna to the Son of David"', '"The Lord is my shepherd"'], 0, 'Luke 2:13-14'),
  ('CHRISTMAS', 'How was Joseph told to take Mary as his wife?', array['In a dream', 'By a letter', 'By the priest', 'By his father'], 0, 'Matthew 1:20'),
  ('CHRISTMAS', 'On which day was the baby circumcised and named Jesus?', array['The eighth day', 'The first day', 'The third day', 'The fortieth day'], 0, 'Luke 2:21'),
  ('BIBLE', 'Who built the ark?', array['Noah', 'Abraham', 'Moses', 'Jacob'], 0, 'Genesis 6:13-14'),
  ('BIBLE', 'For how many days and nights did it rain during the flood?', array['40', '7', '12', '100'], 0, 'Genesis 7:12'),
  ('BIBLE', 'Who was swallowed by a great fish?', array['Jonah', 'Elijah', 'Peter', 'Paul'], 0, 'Jonah 1:17'),
  ('BIBLE', 'What is the first book of the Bible?', array['Genesis', 'Exodus', 'Matthew', 'Psalms'], 0, 'Genesis 1:1'),
  ('BIBLE', 'Who defeated the giant Goliath?', array['David', 'Samson', 'Saul', 'Jonathan'], 0, '1 Samuel 17'),
  ('BIBLE', 'How many apostles did Jesus choose?', array['12', '7', '10', '70'], 0, 'Mark 3:14'),
  ('BIBLE', 'Which disciple denied Jesus three times?', array['Peter', 'John', 'Thomas', 'Andrew'], 0, 'Luke 22:61'),
  ('BIBLE', 'Who led the Israelites out of Egypt?', array['Moses', 'Joshua', 'Aaron', 'Joseph'], 0, 'Exodus 3:10'),
  ('BIBLE', 'What was the first sign (miracle) Jesus did?', array['Turned water into wine', 'Fed five thousand', 'Walked on water', 'Raised Lazarus'], 0, 'John 2:11'),
  ('BIBLE', 'Who was thrown into the lions'' den?', array['Daniel', 'Joseph', 'Jeremiah', 'Shadrach'], 0, 'Daniel 6:16'),
  ('BIBLE', 'In which book is the verse "Jesus wept"?', array['John', 'Luke', 'Mark', 'Matthew'], 0, 'John 11:35'),
  ('BIBLE', 'Whose great strength was lost when his hair was cut?', array['Samson', 'Gideon', 'Absalom', 'Elijah'], 0, 'Judges 16:17-19'),
  ('BIBLE', 'Which Psalm begins "The Lord is my shepherd"?', array['Psalm 23', 'Psalm 1', 'Psalm 91', 'Psalm 121'], 0, 'Psalm 23:1'),
  ('BIBLE', 'How many books are in the Bible?', array['66', '39', '27', '73'], 0, null),
  ('BIBLE', 'Who wrote the most letters in the New Testament?', array['Paul', 'Peter', 'John', 'James'], 0, null),
  ('BIBLE', 'Who was the mother of the prophet Samuel?', array['Hannah', 'Sarah', 'Rachel', 'Ruth'], 0, '1 Samuel 1:20'),
  ('BIBLE', 'In which river was Jesus baptized?', array['Jordan', 'Nile', 'Euphrates', 'Tigris'], 0, 'Mark 1:9'),
  ('BIBLE', 'Which disciple betrayed Jesus?', array['Judas Iscariot', 'Thomas', 'Matthew', 'Philip'], 0, 'Matthew 26:14-16'),
  ('BIBLE', 'What was the bread from heaven in the wilderness called?', array['Manna', 'Matzah', 'Showbread', 'Quail'], 0, 'Exodus 16:31'),
  ('BIBLE', 'How many qualities make up the fruit of the Spirit in Galatians 5?', array['9', '7', '10', '12'], 0, 'Galatians 5:22-23')
on conflict do nothing;

notify pgrst, 'reload schema';

-- Check it worked: the Superadmin, and the question count by category.
select full_name, phone, access_level from members where access_level > 0 order by access_level desc, full_name;
select category, count(*) from quiz_questions group by category;
