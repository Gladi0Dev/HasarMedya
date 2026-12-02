-- ============================================================================
-- Academy: the sample course, for a database that has academy.sql applied.
--
-- PLACEHOLDER CONTENT. This is the same sample course the demo shows
-- (src/features/academy/seed.ts); this file is generated from it. Replace the
-- texts with the real course before inviting anyone.
--
-- The course is given to the oldest admin profile and is published at once.
-- With no admin profile yet, nothing is inserted: make yourself admin first
-- (see schema.sql) and run this again. Safe to run twice: existing rows are
-- left alone.
--
-- Note for testing: an instructor earns no points for a course they teach
-- (xp.sql). Admins are exempt, so the admin who owns this course can try it.
-- ============================================================================

insert into academy_courses (slug, title_tr, title_en, summary_tr, summary_en, level, instructor_id, position, published)
select $t$home-studio-voice$t$, $t$Ev stüdyosunda temiz ses kaydı$t$, $t$Clean voice recording in a home studio$t$,
  $t$Pahalı ekipman olmadan, odanı ve mikrofonunu doğru kullanarak temiz bir ses kaydı almanın temelleri.$t$,
  $t$The basics of getting a clean voice recording without expensive gear, by using your room and microphone well.$t$,
  $t$beginner$t$, p.id, 1, true
from (select id from profiles where role = 'admin' order by created_at limit 1) p
on conflict (slug) do nothing;

-- Lesson 1: The room and echo
insert into academy_lessons (course_id, position, title_tr, title_en, body_tr, body_en, minutes)
select c.id, 1, $t$Oda ve yankı$t$, $t$The room and echo$t$,
$t$Mikrofon yalnızca sesini değil, odayı da kaydeder. Boş ve sert yüzeyli bir odada ses duvarlardan yansır ve kayda yankı olarak karışır. Sonradan temizlemesi zor olduğu için en iyi çözüm, yankıyı kayıt anında azaltmaktır.

![Kumaşlarla yumuşatılmış küçük bir kayıt köşesi](media/academy/lesson-room.webp)

Küçük bir ev için genel yaklaşım şudur:
- Yumuşak ve düzensiz yüzeyleri çoğalt: halı, perde, kitaplık, yatak, kalın battaniye.
- Çıplak bir duvara ya da cama doğrudan konuşmaktan kaçın.
- Mümkünse eşyayla dolu, küçük bir oda seç.

Bir odanın yankısını denemek kolaydır: odanın ortasında bir kez alkışla ve sesin ne kadar sürede kaybolduğunu dinle. Uzun ve tınlayan bir iz varsa oda fazla yankılıdır.

Gürültü de aynı derecede önemlidir. Buzdolabı, bilgisayar fanı, dışarıdaki trafik ve klima kayda girer. Kayda başlamadan önce birkaç saniyelik sessiz bir kayıt alıp kulaklıkla dinlemek, sorunları erken yakalamanın basit yoludur.$t$,
$t$A microphone records the room as well as your voice. In an empty room with hard surfaces, sound bounces off the walls and ends up in the recording as echo. It is hard to remove afterwards, so the best fix is to reduce it while recording.

![A small recording corner softened with fabrics](media/academy/lesson-room.webp)

A general approach for a small home:
- Add soft, uneven surfaces: rugs, curtains, bookshelves, a bed, thick blankets.
- Avoid speaking straight at a bare wall or a window.
- If you can, pick a small room full of furniture.

Testing a room is easy: clap once in the middle and listen to how long the sound takes to die away. A long, ringing tail means the room is too live.

Noise matters just as much. A fridge, a computer fan, traffic outside and an air conditioner all end up in the recording. Before you start, record a few seconds of silence and listen back on headphones; it is a simple way to catch problems early.$t$,
  6
from academy_courses c where c.slug = $t$home-studio-voice$t$
on conflict (course_id, position) do nothing;

-- Lesson 2: Microphone distance and the pop filter
insert into academy_lessons (course_id, position, title_tr, title_en, body_tr, body_en, minutes)
select c.id, 2, $t$Mikrofon mesafesi ve pop filtresi$t$, $t$Microphone distance and the pop filter$t$,
$t$Mikrofona çok yaklaşmak sesi kalın ve dolgun yapar ama nefesi ve "p", "b" patlamalarını da artırır. Çok uzaklaşmak ise odanın sesini fazla alır. Çoğu durumda ağızdan yaklaşık 10-20 cm uzaklık iyi bir başlangıç noktasıdır; en iyi mesafe mikrofona ve sese göre değişir.

![Pop filtreli bir mikrofon](media/academy/lesson-mic.webp)

Pop filtresi (patlama önleyici), ağız ile mikrofon arasına konan ince bir ağdır. Patlayıcı seslerin hava darbesini yavaşlatır. Genelde mikrofonun birkaç cm önüne yerleştirilir.

Ek ipuçları:
- Mikrofona tam karşıdan değil, biraz yandan ya da hafif yukarıdan konuşmak patlamaları azaltabilir.
- Kayıt boyunca mesafeyi yaklaşık sabit tutmaya çalış; başını sağa sola çevirmek ses seviyesini değiştirir.
- Birkaç deneme kaydı alıp kulaklıkla karşılaştır.$t$,
$t$Getting very close to the microphone makes the voice fuller but also boosts breath and the bursts on "p" and "b" sounds. Moving far away picks up more of the room. In many cases about 10 to 20 cm from the mouth is a good starting point; the best distance depends on the microphone and the voice.

![A microphone with a pop filter](media/academy/lesson-mic.webp)

A pop filter is a thin mesh placed between your mouth and the microphone. It slows down the air blast from plosive sounds. It usually sits a few centimetres in front of the microphone.

More tips:
- Speaking slightly from the side or a little above the microphone, rather than straight at it, can reduce plosives.
- Try to keep the distance roughly steady while recording; turning your head changes the level.
- Record a few test takes and compare them on headphones.$t$,
  7
from academy_courses c where c.slug = $t$home-studio-voice$t$
on conflict (course_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 1, $t$Mikrofona çok yaklaşınca en belirgin risk nedir?$t$, $t$What is the clearest risk of getting too close to the microphone?$t$,
  array[$t$Nefes ve patlama seslerinin artması$t$, $t$Odanın yankısının artması$t$, $t$Sesin tamamen kaybolması$t$],
  array[$t$More breath and plosive noise$t$, $t$More room echo$t$, $t$The voice disappearing completely$t$],
  0
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 2
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 2, $t$Pop filtresi ne işe yarar?$t$, $t$What does a pop filter do?$t$,
  array[$t$Odadaki yankıyı yok eder$t$, $t$Patlayıcı seslerin hava darbesini yavaşlatır$t$, $t$Kayıt seviyesini otomatik yükseltir$t$, $t$Mikrofonu elektrik gürültüsünden korur$t$],
  array[$t$Removes the echo in the room$t$, $t$Slows the air blast of plosive sounds$t$, $t$Raises the recording level automatically$t$, $t$Shields the microphone from electrical noise$t$],
  1
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 2
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 3, $t$Kayıt sırasında mesafe için hangisi iyi bir alışkanlıktır?$t$, $t$Which is a good habit for distance while recording?$t$,
  array[$t$Her cümlede mikrofona yaklaşıp uzaklaşmak$t$, $t$Mesafeyi kayıt boyunca yaklaşık sabit tutmak$t$, $t$Mikrofonu ağza değecek kadar yaklaştırmak$t$],
  array[$t$Moving closer and further on every sentence$t$, $t$Keeping the distance roughly steady throughout$t$, $t$Putting the microphone right against the mouth$t$],
  1
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 2
on conflict (lesson_id, position) do nothing;

-- Lesson 3: Gain setting and clipping
insert into academy_lessons (course_id, position, title_tr, title_en, body_tr, body_en, minutes)
select c.id, 3, $t$Kazanç ayarı ve kırpılma$t$, $t$Gain setting and clipping$t$,
$t$Kazanç (gain), mikrofon sinyalinin kayıt cihazına girmeden önce ne kadar yükseltildiğini belirler. Çok düşükse kayıt fısıltı gibi çıkar ve sonradan yükseltince gürültü de yükselir. Çok yüksekse ses kırpılır.

![Ses seviyesi göstergesi](media/academy/lesson-gain.webp)

Kırpılma (clipping), sinyalin dijital sistemin taşıyabileceği en yüksek seviyeyi (0 dBFS) aşmasıyla oluşur. Tepeler kesilir, ses çatlak ve bozuk duyulur. Kırpılmış bir kaydı sonradan gerçekten onarmak genellikle mümkün değildir.

Yaygın bir pratik, en yüksek tepeleri 0 dBFS'in belirgin biçimde altında bırakmaktır. Kabaca -12 ile -6 dBFS arası birçok kayıt için rahat bir aralıktır. Böylece beklenmedik yüksek bir kelimeye de pay kalır.

Ayarlamak için:
- Söyleyeceğin en yüksek sesli bölümü dene (gülmek ya da vurgu gibi).
- Kayıt ölçerine bak ve gain'i tepeler hedef aralıkta kalacak şekilde ayarla.
- Kayıt sırasında ölçeri izle; kırmızıya yaklaşırsan gain'i düşür ve baştan al.$t$,
$t$Gain sets how much the microphone signal is boosted before it reaches the recorder. If it is too low, the recording is faint, and boosting it later raises the noise too. If it is too high, the sound clips.

![A level meter](media/academy/lesson-gain.webp)

Clipping happens when the signal goes past the highest level a digital system can hold (0 dBFS). The peaks are cut off and the sound becomes harsh and distorted. A clipped recording usually cannot be truly repaired afterwards.

A common practice is to keep the loudest peaks clearly below 0 dBFS. Roughly -12 to -6 dBFS is a comfortable range for many recordings. That leaves room for an unexpectedly loud word.

To set it:
- Try the loudest part of what you will say (a laugh or an emphasis).
- Watch the meter and set the gain so the peaks stay in the target range.
- Keep an eye on the meter while recording; if it gets near red, lower the gain and take it again.$t$,
  8
from academy_courses c where c.slug = $t$home-studio-voice$t$
on conflict (course_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 1, $t$Kırpılma (clipping) nedir?$t$, $t$What is clipping?$t$,
  array[$t$Sinyalin 0 dBFS'i aşıp tepelerin kesilmesi$t$, $t$Kaydın sondan kısaltılması$t$, $t$Odadaki yankının kayda karışması$t$],
  array[$t$The signal passing 0 dBFS and the peaks being cut off$t$, $t$Trimming the end of the recording$t$, $t$Room echo getting into the recording$t$],
  0
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 3
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 2, $t$Tepe seviyesi için yaygın bir hedef aralık hangisidir?$t$, $t$Which is a common target range for peak level?$t$,
  array[$t$Tam 0 dBFS'e dayanmak$t$, $t$Kabaca -12 ile -6 dBFS arası$t$, $t$-60 dBFS civarı$t$, $t$Seviyenin önemi yoktur$t$],
  array[$t$Touching exactly 0 dBFS$t$, $t$Roughly -12 to -6 dBFS$t$, $t$Around -60 dBFS$t$, $t$Level does not matter$t$],
  1
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 3
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 3, $t$Kırpılmış bir kayıt hakkında hangisi doğrudur?$t$, $t$What is true about a clipped recording?$t$,
  array[$t$Genellikle sonradan tam olarak onarılamaz$t$, $t$Sesi küçültünce bozulma kaybolur$t$, $t$Bu bir sorun değil, normaldir$t$],
  array[$t$It usually cannot be fully repaired afterwards$t$, $t$Turning it down removes the distortion$t$, $t$It is normal and not a problem$t$],
  0
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 3
on conflict (lesson_id, position) do nothing;

-- Lesson 4: The delivery file
insert into academy_lessons (course_id, position, title_tr, title_en, body_tr, body_en, minutes)
select c.id, 4, $t$Teslim dosyası$t$, $t$The delivery file$t$,
$t$Kaydı bir başkasına (editör, yapımcı ya da müşteri) teslim ederken yaygın bir pratik, sıkıştırılmamış bir WAV dosyası vermektir. Birçok iş akışında 48 kHz örnekleme hızı, 24 bit derinlik ve tek kanal (mono) kabul gören bir ayardır. Tek mikrofonla konuşma kaydı yapıyorsan mono yeterlidir.

![Düzenleme programında tek kanallı bir ses dalgası](media/academy/lesson-delivery.webp)

Mümkünse ham, işlenmemiş kaydı teslim et. Gürültü giderme, sıkıştırma, eşitleme ya da normalize etme gibi işlemleri uygularsan, kaydı alan kişi bunları geri alamaz. İşleme kararı genellikle sonraki aşamaya bırakılır.

Teslimden önce:
- Kaydı baştan sona bir kez kulaklıkla dinle.
- Dosyaya anlaşılır bir ad ver (örneğin proje_adi_bolum_01.wav).
- Teslim biçimi için karşı tarafın isteklerini önceden sor; bazen farklı bir biçim isteyebilirler.$t$,
$t$When you hand a recording to someone else (an editor, a producer or a client), a common practice is to deliver an uncompressed WAV file. For many workflows, 48 kHz sample rate, 24-bit depth and a single channel (mono) is an accepted setting. If you record speech with one microphone, mono is enough.

![A single-channel waveform in an audio editor](media/academy/lesson-delivery.webp)

If possible, deliver the raw, unprocessed recording. If you apply noise reduction, compression, EQ or normalising, the person receiving it cannot undo that. The processing decisions are usually left to the next stage.

Before delivering:
- Listen to the whole recording once on headphones.
- Give the file a clear name (for example project_name_part_01.wav).
- Ask in advance what the other side wants; sometimes they ask for a different format.$t$,
  6
from academy_courses c where c.slug = $t$home-studio-voice$t$
on conflict (course_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 1, $t$Yaygın bir teslim biçimi hangisidir?$t$, $t$Which is a common delivery format?$t$,
  array[$t$WAV, 48 kHz, 24 bit, mono$t$, $t$Düşük bit hızlı sıkıştırılmış dosya$t$, $t$Ekran kaydından alınan ses$t$],
  array[$t$WAV, 48 kHz, 24-bit, mono$t$, $t$A low-bitrate compressed file$t$, $t$Audio taken from a screen recording$t$],
  0
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 4
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 2, $t$Neden işlenmemiş ham kayıt teslim edilir?$t$, $t$Why deliver the raw, unprocessed recording?$t$,
  array[$t$Dosya daha küçük olduğu için$t$, $t$Uygulanan işlemler sonradan geri alınamayabilir$t$, $t$Ham kayıt her zaman daha iyi duyulur$t$],
  array[$t$Because the file is smaller$t$, $t$Applied processing may not be undoable later$t$, $t$Raw audio always sounds better$t$],
  1
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 4
on conflict (lesson_id, position) do nothing;

insert into academy_quiz_questions (lesson_id, position, prompt_tr, prompt_en, options_tr, options_en, correct_index)
select l.id, 3, $t$Teslimden önce hangisi iyi bir adımdır?$t$, $t$Which is a good step before delivering?$t$,
  array[$t$Kaydı hiç dinlemeden göndermek$t$, $t$Kaydı baştan sona kulaklıkla dinlemek$t$, $t$Dosya adını rastgele bırakmak$t$, $t$Tüm efektleri son anda eklemek$t$],
  array[$t$Sending it without listening$t$, $t$Listening to the whole recording on headphones$t$, $t$Leaving the file name random$t$, $t$Adding every effect at the last moment$t$],
  1
from academy_lessons l join academy_courses c on c.id = l.course_id
where c.slug = $t$home-studio-voice$t$ and l.position = 4
on conflict (lesson_id, position) do nothing;
