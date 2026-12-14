-- Run once in the Supabase SQL Editor (galileeindia project), BEFORE the
-- website update that shows Telugu in the quiz is deployed.
--
-- Adds a Telugu version of each quiz question and its four answers (same
-- order as the English answers), and fills it in for the 40 starter questions.
-- Edit any wording at /admin/games/questions.

alter table quiz_questions add column if not exists question_te text;
alter table quiz_questions add column if not exists options_te text[];
alter table quiz_questions drop constraint if exists quiz_questions_options_te_check;
alter table quiz_questions
  add constraint quiz_questions_options_te_check check (options_te is null or array_length(options_te, 1) = 4);

update quiz_questions q
set question_te = t.question_te, options_te = t.options_te
from (values
  ('In which town was Jesus born?', 'యేసు ఏ ఊరిలో జన్మించాడు?', array['బేత్లెహేము', 'నజరేతు', 'యెరూషలేము', 'కపెర్నహూము']),
  ('Which Roman emperor ordered the census at the time Jesus was born?', 'యేసు పుట్టిన కాలంలో జనాభా లెక్కల కోసం ఆజ్ఞ ఇచ్చిన రోమా చక్రవర్తి ఎవరు?', array['కైసరు ఔగుస్తు', 'నీరో', 'తిబెరి కైసరు', 'జూలియస్ సీజర్']),
  ('Where did Mary lay baby Jesus after He was born?', 'మరియ బాల యేసును ఎక్కడ పడుకోబెట్టింది?', array['పశువుల తొట్టిలో', 'ఊయలలో', 'బుట్టలో', 'పడవలో']),
  ('Which angel brought Mary the news that she would have a son?', 'మరియకు కుమారుడు పుడతాడనే వార్త తెచ్చిన దూత ఎవరు?', array['గబ్రియేలు', 'మిఖాయేలు', 'రఫాయేలు', 'ఊరియేలు']),
  ('Which name of Jesus means "God with us"?', '"దేవుడు మనకు తోడు" అని అర్థమిచ్చే యేసు పేరు ఏది?', array['ఇమ్మానుయేలు', 'హోసన్నా', 'మరనాత', 'హల్లెలూయా']),
  ('Who first heard from the angels that the Saviour was born?', 'రక్షకుడు పుట్టాడని దూతల ద్వారా మొదట విన్నది ఎవరు?', array['గొర్రెల కాపరులు', 'జ్ఞానులు', 'యాజకులు', 'జాలరులు']),
  ('What led the wise men to Jesus?', 'జ్ఞానులను యేసు దగ్గరకు నడిపించినది ఏది?', array['నక్షత్రం', 'దూత', 'మేఘం', 'ప్రవక్త']),
  ('Which gifts did the wise men bring?', 'జ్ఞానులు ఏ కానుకలు తెచ్చారు?', array['బంగారం, సాంబ్రాణి, బోళం', 'వెండి, నూనె, రొట్టె', 'బంగారం, వెండి, ఆభరణాలు', 'సుగంధ ద్రవ్యాలు, ద్రాక్షారసం, వస్త్రం']),
  ('Which king tried to kill the baby Jesus?', 'బాల యేసును చంపాలని చూసిన రాజు ఎవరు?', array['హేరోదు', 'ఫరో', 'సౌలు', 'నెబుకద్నెజరు']),
  ('Where did Joseph take Mary and Jesus to escape from Herod?', 'హేరోదు నుండి తప్పించుకోవడానికి యోసేపు మరియను, యేసును ఎక్కడికి తీసుకువెళ్ళాడు?', array['ఐగుప్తు', 'బబులోను', 'రోమా', 'గలిలయ']),
  ('Which relative of Mary became the mother of John the Baptist?', 'బాప్తిస్మమిచ్చు యోహాను తల్లి అయిన మరియ బంధువు ఎవరు?', array['ఎలీసబెతు', 'అన్న', 'మార్త', 'సలోమే']),
  ('What happened to Zechariah when he doubted the angel''s message?', 'దూత మాటను సందేహించినప్పుడు జెకర్యాకు ఏమైంది?', array['మాట్లాడలేకపోయాడు', 'గుడ్డివాడయ్యాడు', 'నిద్రపోయాడు', 'వినికిడి కోల్పోయాడు']),
  ('In which town did Mary and Joseph live before they went to Bethlehem?', 'బేత్లెహేముకు వెళ్ళక ముందు మరియ, యోసేపు ఏ ఊరిలో నివసించారు?', array['నజరేతు', 'బేతనియ', 'యెరికో', 'కానా']),
  ('Which old man held baby Jesus in the temple and praised God?', 'దేవాలయంలో బాల యేసును ఎత్తుకొని దేవుని స్తుతించిన వృద్ధుడు ఎవరు?', array['సుమెయోను', 'జెకర్యా', 'ఏలీ', 'నీకొదేము']),
  ('Which prophetess spoke about Jesus in the temple?', 'దేవాలయంలో యేసును గురించి మాట్లాడిన ప్రవక్త్రి ఎవరు?', array['అన్న', 'దెబోరా', 'మిర్యాము', 'హుల్దా']),
  ('Joseph belonged to the house and family line of which king?', 'యోసేపు ఏ రాజు వంశానికి చెందినవాడు?', array['దావీదు', 'సొలొమోను', 'సౌలు', 'హిజ్కియా']),
  ('Which prophet foretold that the ruler of Israel would come from Bethlehem?', 'ఇశ్రాయేలును ఏలువాడు బేత్లెహేము నుండి వస్తాడని ముందే చెప్పిన ప్రవక్త ఎవరు?', array['మీకా', 'యెషయా', 'యిర్మీయా', 'మలాకీ']),
  ('What did the angels praise God with?', 'దూతలు ఏ మాటలతో దేవుని స్తుతించారు?', array['"సర్వోన్నతమైన స్థలములలో దేవునికి మహిమ"', '"పరిశుద్ధుడు, పరిశుద్ధుడు, పరిశుద్ధుడు"', '"దావీదు కుమారునికి జయము"', '"యెహోవా నా కాపరి"']),
  ('How was Joseph told to take Mary as his wife?', 'మరియను భార్యగా చేర్చుకోమని యోసేపుకు ఎలా తెలియజేయబడింది?', array['కలలో', 'ఉత్తరం ద్వారా', 'యాజకుని ద్వారా', 'తన తండ్రి ద్వారా']),
  ('On which day was the baby circumcised and named Jesus?', 'శిశువుకు ఏ రోజున సున్నతి చేసి యేసు అని పేరు పెట్టారు?', array['ఎనిమిదవ రోజున', 'మొదటి రోజున', 'మూడవ రోజున', 'నలభైయవ రోజున']),
  ('Who built the ark?', 'ఓడను కట్టినది ఎవరు?', array['నోవహు', 'అబ్రాహాము', 'మోషే', 'యాకోబు']),
  ('For how many days and nights did it rain during the flood?', 'జలప్రళయంలో ఎన్ని రాత్రింబగళ్ళు వర్షం కురిసింది?', array['40', '7', '12', '100']),
  ('Who was swallowed by a great fish?', 'గొప్ప చేప ఎవరిని మింగింది?', array['యోనా', 'ఏలీయా', 'పేతురు', 'పౌలు']),
  ('What is the first book of the Bible?', 'బైబిల్లో మొదటి పుస్తకం ఏది?', array['ఆదికాండము', 'నిర్గమకాండము', 'మత్తయి', 'కీర్తనలు']),
  ('Who defeated the giant Goliath?', 'గొల్యాతు అనే బలాఢ్యుని ఓడించినది ఎవరు?', array['దావీదు', 'సమ్సోను', 'సౌలు', 'యోనాతాను']),
  ('How many apostles did Jesus choose?', 'యేసు ఎంతమంది అపొస్తలులను ఏర్పరచుకున్నాడు?', array['12', '7', '10', '70']),
  ('Which disciple denied Jesus three times?', 'యేసును మూడుసార్లు ఎరుగనని చెప్పిన శిష్యుడు ఎవరు?', array['పేతురు', 'యోహాను', 'తోమా', 'అంద్రెయ']),
  ('Who led the Israelites out of Egypt?', 'ఇశ్రాయేలీయులను ఐగుప్తు నుండి బయటికి నడిపించినది ఎవరు?', array['మోషే', 'యెహోషువ', 'అహరోను', 'యోసేపు']),
  ('What was the first sign (miracle) Jesus did?', 'యేసు చేసిన మొదటి సూచక క్రియ (అద్భుతం) ఏది?', array['నీటిని ద్రాక్షారసంగా మార్చాడు', 'ఐదు వేల మందికి ఆహారం పెట్టాడు', 'నీటిపై నడిచాడు', 'లాజరును లేపాడు']),
  ('Who was thrown into the lions'' den?', 'సింహాల గుహలో వేయబడినది ఎవరు?', array['దానియేలు', 'యోసేపు', 'యిర్మీయా', 'షద్రకు']),
  ('In which book is the verse "Jesus wept"?', '"యేసు కన్నీళ్లు విడిచెను" అనే వచనం ఏ పుస్తకంలో ఉంది?', array['యోహాను', 'లూకా', 'మార్కు', 'మత్తయి']),
  ('Whose great strength was lost when his hair was cut?', 'తల వెంట్రుకలు కత్తిరించినప్పుడు ఎవరి గొప్ప బలం పోయింది?', array['సమ్సోను', 'గిద్యోను', 'అబ్షాలోము', 'ఏలీయా']),
  ('Which Psalm begins "The Lord is my shepherd"?', '"యెహోవా నా కాపరి" అని ఏ కీర్తన మొదలవుతుంది?', array['కీర్తన 23', 'కీర్తన 1', 'కీర్తన 91', 'కీర్తన 121']),
  ('How many books are in the Bible?', 'బైబిల్లో ఎన్ని పుస్తకాలు ఉన్నాయి?', array['66', '39', '27', '73']),
  ('Who wrote the most letters in the New Testament?', 'క్రొత్త నిబంధనలో ఎక్కువ పత్రికలు వ్రాసినది ఎవరు?', array['పౌలు', 'పేతురు', 'యోహాను', 'యాకోబు']),
  ('Who was the mother of the prophet Samuel?', 'ప్రవక్తయైన సమూయేలు తల్లి ఎవరు?', array['హన్నా', 'శారా', 'రాహేలు', 'రూతు']),
  ('In which river was Jesus baptized?', 'యేసు ఏ నదిలో బాప్తిస్మం పొందాడు?', array['యొర్దాను', 'నైలు', 'యూఫ్రటీసు', 'టైగ్రిస్']),
  ('Which disciple betrayed Jesus?', 'యేసును అప్పగించిన శిష్యుడు ఎవరు?', array['ఇస్కరియోతు యూదా', 'తోమా', 'మత్తయి', 'ఫిలిప్పు']),
  ('What was the bread from heaven in the wilderness called?', 'అరణ్యంలో పరలోకం నుండి వచ్చిన ఆహారాన్ని ఏమని పిలిచారు?', array['మన్నా', 'పులియని రొట్టె', 'సన్నిధి రొట్టె', 'పూరేడు పిట్టలు']),
  ('How many qualities make up the fruit of the Spirit in Galatians 5?', 'గలతీయులకు 5వ అధ్యాయంలో ఆత్మ ఫలంలో ఎన్ని గుణాలు ఉన్నాయి?', array['9', '7', '10', '12'])
) as t (question, question_te, options_te)
where q.question = t.question;

notify pgrst, 'reload schema';

-- Check: should show 40 with Telugu.
select count(*) filter (where question_te is not null) as with_telugu, count(*) as total from quiz_questions;
