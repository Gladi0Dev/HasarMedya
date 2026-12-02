-- ============================================================================
-- Academy: add the photos to the sample course lessons.
--
-- Updates the lesson bodies of the home-studio-voice course (matched by course
-- slug and lesson position) with the same texts as src/features/academy/seed.ts;
-- this file is generated from it. A lesson is touched only while its body
-- holds no image yet (no "media/academy/"), so an instructor's later edits are
-- never overwritten. Safe to run twice: the second run changes nothing.
--
-- The image files live in public/media/academy/ and ship with the site.
-- ============================================================================

-- Lesson 1: The room and echo
update academy_lessons l
set body_tr = $t$Mikrofon yalnızca sesini değil, odayı da kaydeder. Boş ve sert yüzeyli bir odada ses duvarlardan yansır ve kayda yankı olarak karışır. Sonradan temizlemesi zor olduğu için en iyi çözüm, yankıyı kayıt anında azaltmaktır.

![Kumaşlarla yumuşatılmış küçük bir kayıt köşesi](media/academy/lesson-room.webp)

Küçük bir ev için genel yaklaşım şudur:
- Yumuşak ve düzensiz yüzeyleri çoğalt: halı, perde, kitaplık, yatak, kalın battaniye.
- Çıplak bir duvara ya da cama doğrudan konuşmaktan kaçın.
- Mümkünse eşyayla dolu, küçük bir oda seç.

Bir odanın yankısını denemek kolaydır: odanın ortasında bir kez alkışla ve sesin ne kadar sürede kaybolduğunu dinle. Uzun ve tınlayan bir iz varsa oda fazla yankılıdır.

Gürültü de aynı derecede önemlidir. Buzdolabı, bilgisayar fanı, dışarıdaki trafik ve klima kayda girer. Kayda başlamadan önce birkaç saniyelik sessiz bir kayıt alıp kulaklıkla dinlemek, sorunları erken yakalamanın basit yoludur.$t$,
    body_en = $t$A microphone records the room as well as your voice. In an empty room with hard surfaces, sound bounces off the walls and ends up in the recording as echo. It is hard to remove afterwards, so the best fix is to reduce it while recording.

![A small recording corner softened with fabrics](media/academy/lesson-room.webp)

A general approach for a small home:
- Add soft, uneven surfaces: rugs, curtains, bookshelves, a bed, thick blankets.
- Avoid speaking straight at a bare wall or a window.
- If you can, pick a small room full of furniture.

Testing a room is easy: clap once in the middle and listen to how long the sound takes to die away. A long, ringing tail means the room is too live.

Noise matters just as much. A fridge, a computer fan, traffic outside and an air conditioner all end up in the recording. Before you start, record a few seconds of silence and listen back on headphones; it is a simple way to catch problems early.$t$
from academy_courses c
where c.id = l.course_id and c.slug = $t$home-studio-voice$t$ and l.position = 1
  and l.body_tr not like $t$%media/academy/%$t$
  and l.body_en not like $t$%media/academy/%$t$;

-- Lesson 2: Microphone distance and the pop filter
update academy_lessons l
set body_tr = $t$Mikrofona çok yaklaşmak sesi kalın ve dolgun yapar ama nefesi ve "p", "b" patlamalarını da artırır. Çok uzaklaşmak ise odanın sesini fazla alır. Çoğu durumda ağızdan yaklaşık 10-20 cm uzaklık iyi bir başlangıç noktasıdır; en iyi mesafe mikrofona ve sese göre değişir.

![Pop filtreli bir mikrofon](media/academy/lesson-mic.webp)

Pop filtresi (patlama önleyici), ağız ile mikrofon arasına konan ince bir ağdır. Patlayıcı seslerin hava darbesini yavaşlatır. Genelde mikrofonun birkaç cm önüne yerleştirilir.

Ek ipuçları:
- Mikrofona tam karşıdan değil, biraz yandan ya da hafif yukarıdan konuşmak patlamaları azaltabilir.
- Kayıt boyunca mesafeyi yaklaşık sabit tutmaya çalış; başını sağa sola çevirmek ses seviyesini değiştirir.
- Birkaç deneme kaydı alıp kulaklıkla karşılaştır.$t$,
    body_en = $t$Getting very close to the microphone makes the voice fuller but also boosts breath and the bursts on "p" and "b" sounds. Moving far away picks up more of the room. In many cases about 10 to 20 cm from the mouth is a good starting point; the best distance depends on the microphone and the voice.

![A microphone with a pop filter](media/academy/lesson-mic.webp)

A pop filter is a thin mesh placed between your mouth and the microphone. It slows down the air blast from plosive sounds. It usually sits a few centimetres in front of the microphone.

More tips:
- Speaking slightly from the side or a little above the microphone, rather than straight at it, can reduce plosives.
- Try to keep the distance roughly steady while recording; turning your head changes the level.
- Record a few test takes and compare them on headphones.$t$
from academy_courses c
where c.id = l.course_id and c.slug = $t$home-studio-voice$t$ and l.position = 2
  and l.body_tr not like $t$%media/academy/%$t$
  and l.body_en not like $t$%media/academy/%$t$;

-- Lesson 3: Gain setting and clipping
update academy_lessons l
set body_tr = $t$Kazanç (gain), mikrofon sinyalinin kayıt cihazına girmeden önce ne kadar yükseltildiğini belirler. Çok düşükse kayıt fısıltı gibi çıkar ve sonradan yükseltince gürültü de yükselir. Çok yüksekse ses kırpılır.

![Ses seviyesi göstergesi](media/academy/lesson-gain.webp)

Kırpılma (clipping), sinyalin dijital sistemin taşıyabileceği en yüksek seviyeyi (0 dBFS) aşmasıyla oluşur. Tepeler kesilir, ses çatlak ve bozuk duyulur. Kırpılmış bir kaydı sonradan gerçekten onarmak genellikle mümkün değildir.

Yaygın bir pratik, en yüksek tepeleri 0 dBFS'in belirgin biçimde altında bırakmaktır. Kabaca -12 ile -6 dBFS arası birçok kayıt için rahat bir aralıktır. Böylece beklenmedik yüksek bir kelimeye de pay kalır.

Ayarlamak için:
- Söyleyeceğin en yüksek sesli bölümü dene (gülmek ya da vurgu gibi).
- Kayıt ölçerine bak ve gain'i tepeler hedef aralıkta kalacak şekilde ayarla.
- Kayıt sırasında ölçeri izle; kırmızıya yaklaşırsan gain'i düşür ve baştan al.$t$,
    body_en = $t$Gain sets how much the microphone signal is boosted before it reaches the recorder. If it is too low, the recording is faint, and boosting it later raises the noise too. If it is too high, the sound clips.

![A level meter](media/academy/lesson-gain.webp)

Clipping happens when the signal goes past the highest level a digital system can hold (0 dBFS). The peaks are cut off and the sound becomes harsh and distorted. A clipped recording usually cannot be truly repaired afterwards.

A common practice is to keep the loudest peaks clearly below 0 dBFS. Roughly -12 to -6 dBFS is a comfortable range for many recordings. That leaves room for an unexpectedly loud word.

To set it:
- Try the loudest part of what you will say (a laugh or an emphasis).
- Watch the meter and set the gain so the peaks stay in the target range.
- Keep an eye on the meter while recording; if it gets near red, lower the gain and take it again.$t$
from academy_courses c
where c.id = l.course_id and c.slug = $t$home-studio-voice$t$ and l.position = 3
  and l.body_tr not like $t$%media/academy/%$t$
  and l.body_en not like $t$%media/academy/%$t$;

-- Lesson 4: The delivery file
update academy_lessons l
set body_tr = $t$Kaydı bir başkasına (editör, yapımcı ya da müşteri) teslim ederken yaygın bir pratik, sıkıştırılmamış bir WAV dosyası vermektir. Birçok iş akışında 48 kHz örnekleme hızı, 24 bit derinlik ve tek kanal (mono) kabul gören bir ayardır. Tek mikrofonla konuşma kaydı yapıyorsan mono yeterlidir.

![Düzenleme programında tek kanallı bir ses dalgası](media/academy/lesson-delivery.webp)

Mümkünse ham, işlenmemiş kaydı teslim et. Gürültü giderme, sıkıştırma, eşitleme ya da normalize etme gibi işlemleri uygularsan, kaydı alan kişi bunları geri alamaz. İşleme kararı genellikle sonraki aşamaya bırakılır.

Teslimden önce:
- Kaydı baştan sona bir kez kulaklıkla dinle.
- Dosyaya anlaşılır bir ad ver (örneğin proje_adi_bolum_01.wav).
- Teslim biçimi için karşı tarafın isteklerini önceden sor; bazen farklı bir biçim isteyebilirler.$t$,
    body_en = $t$When you hand a recording to someone else (an editor, a producer or a client), a common practice is to deliver an uncompressed WAV file. For many workflows, 48 kHz sample rate, 24-bit depth and a single channel (mono) is an accepted setting. If you record speech with one microphone, mono is enough.

![A single-channel waveform in an audio editor](media/academy/lesson-delivery.webp)

If possible, deliver the raw, unprocessed recording. If you apply noise reduction, compression, EQ or normalising, the person receiving it cannot undo that. The processing decisions are usually left to the next stage.

Before delivering:
- Listen to the whole recording once on headphones.
- Give the file a clear name (for example project_name_part_01.wav).
- Ask in advance what the other side wants; sometimes they ask for a different format.$t$
from academy_courses c
where c.id = l.course_id and c.slug = $t$home-studio-voice$t$ and l.position = 4
  and l.body_tr not like $t$%media/academy/%$t$
  and l.body_en not like $t$%media/academy/%$t$;
