import type { Course, Lesson } from './types'

// PLACEHOLDER SAMPLE CONTENT for the demo and for trying the screens. It is a
// single short course meant to be replaced by the instructors' real lessons.
// The right answers live in `seedAnswers`, apart from the questions, the same
// way the live site keeps them out of the browser.

const paragraphs = (...parts: string[]) => parts.join('\n\n')

export const SEED_COURSE_ID = 'course-home-studio'

export const SEED_COURSES: Course[] = [
  {
    id: SEED_COURSE_ID,
    slug: 'home-studio-voice',
    title: { tr: 'Ev stüdyosunda temiz ses kaydı', en: 'Clean voice recording in a home studio' },
    summary: {
      tr: 'Pahalı ekipman olmadan, odanı ve mikrofonunu doğru kullanarak temiz bir ses kaydı almanın temelleri.',
      en: 'The basics of getting a clean voice recording without expensive gear, by using your room and microphone well.'
    },
    level: 'beginner',
    cover: 'studio',
    instructor: { id: 'ilke', name: 'İlke' },
    lessonCount: 4,
    minutes: 0 // filled in below from the lessons
  }
]

export const SEED_LESSONS: Lesson[] = [
  {
    id: 'lesson-room',
    cover: 'media/academy/lesson-room.webp',
    courseId: SEED_COURSE_ID,
    order: 1,
    title: { tr: 'Oda ve yankı', en: 'The room and echo' },
    minutes: 6,
    hasQuiz: false,
    quiz: [],
    body: {
      tr: paragraphs(
        'Mikrofon yalnızca sesini değil, odayı da kaydeder. Boş ve sert yüzeyli bir odada ses duvarlardan yansır ve kayda yankı olarak karışır. Sonradan temizlemesi zor olduğu için en iyi çözüm, yankıyı kayıt anında azaltmaktır.',
        '![Kumaşlarla yumuşatılmış küçük bir kayıt köşesi](media/academy/lesson-room.webp)',
        'Küçük bir ev için genel yaklaşım şudur:\n- Yumuşak ve düzensiz yüzeyleri çoğalt: halı, perde, kitaplık, yatak, kalın battaniye.\n- Çıplak bir duvara ya da cama doğrudan konuşmaktan kaçın.\n- Mümkünse eşyayla dolu, küçük bir oda seç.',
        'Bir odanın yankısını denemek kolaydır: odanın ortasında bir kez alkışla ve sesin ne kadar sürede kaybolduğunu dinle. Uzun ve tınlayan bir iz varsa oda fazla yankılıdır.',
        'Gürültü de aynı derecede önemlidir. Buzdolabı, bilgisayar fanı, dışarıdaki trafik ve klima kayda girer. Kayda başlamadan önce birkaç saniyelik sessiz bir kayıt alıp kulaklıkla dinlemek, sorunları erken yakalamanın basit yoludur.'
      ),
      en: paragraphs(
        'A microphone records the room as well as your voice. In an empty room with hard surfaces, sound bounces off the walls and ends up in the recording as echo. It is hard to remove afterwards, so the best fix is to reduce it while recording.',
        '![A small recording corner softened with fabrics](media/academy/lesson-room.webp)',
        'A general approach for a small home:\n- Add soft, uneven surfaces: rugs, curtains, bookshelves, a bed, thick blankets.\n- Avoid speaking straight at a bare wall or a window.\n- If you can, pick a small room full of furniture.',
        'Testing a room is easy: clap once in the middle and listen to how long the sound takes to die away. A long, ringing tail means the room is too live.',
        'Noise matters just as much. A fridge, a computer fan, traffic outside and an air conditioner all end up in the recording. Before you start, record a few seconds of silence and listen back on headphones; it is a simple way to catch problems early.'
      )
    }
  },
  {
    id: 'lesson-mic',
    cover: 'media/academy/lesson-mic.webp',
    courseId: SEED_COURSE_ID,
    order: 2,
    title: { tr: 'Mikrofon mesafesi ve pop filtresi', en: 'Microphone distance and the pop filter' },
    minutes: 7,
    hasQuiz: true,
    body: {
      tr: paragraphs(
        'Mikrofona çok yaklaşmak sesi kalın ve dolgun yapar ama nefesi ve "p", "b" patlamalarını da artırır. Çok uzaklaşmak ise odanın sesini fazla alır. Çoğu durumda ağızdan yaklaşık 10-20 cm uzaklık iyi bir başlangıç noktasıdır; en iyi mesafe mikrofona ve sese göre değişir.',
        '![Pop filtreli bir mikrofon](media/academy/lesson-mic.webp)',
        'Pop filtresi (patlama önleyici), ağız ile mikrofon arasına konan ince bir ağdır. Patlayıcı seslerin hava darbesini yavaşlatır. Genelde mikrofonun birkaç cm önüne yerleştirilir.',
        'Ek ipuçları:\n- Mikrofona tam karşıdan değil, biraz yandan ya da hafif yukarıdan konuşmak patlamaları azaltabilir.\n- Kayıt boyunca mesafeyi yaklaşık sabit tutmaya çalış; başını sağa sola çevirmek ses seviyesini değiştirir.\n- Birkaç deneme kaydı alıp kulaklıkla karşılaştır.'
      ),
      en: paragraphs(
        'Getting very close to the microphone makes the voice fuller but also boosts breath and the bursts on "p" and "b" sounds. Moving far away picks up more of the room. In many cases about 10 to 20 cm from the mouth is a good starting point; the best distance depends on the microphone and the voice.',
        '![A microphone with a pop filter](media/academy/lesson-mic.webp)',
        'A pop filter is a thin mesh placed between your mouth and the microphone. It slows down the air blast from plosive sounds. It usually sits a few centimetres in front of the microphone.',
        'More tips:\n- Speaking slightly from the side or a little above the microphone, rather than straight at it, can reduce plosives.\n- Try to keep the distance roughly steady while recording; turning your head changes the level.\n- Record a few test takes and compare them on headphones.'
      )
    },
    quiz: [
      {
        id: 'q-mic-1',
        prompt: {
          tr: 'Mikrofona çok yaklaşınca en belirgin risk nedir?',
          en: 'What is the clearest risk of getting too close to the microphone?'
        },
        options: [
          { tr: 'Nefes ve patlama seslerinin artması', en: 'More breath and plosive noise' },
          { tr: 'Odanın yankısının artması', en: 'More room echo' },
          { tr: 'Sesin tamamen kaybolması', en: 'The voice disappearing completely' }
        ]
      },
      {
        id: 'q-mic-2',
        prompt: { tr: 'Pop filtresi ne işe yarar?', en: 'What does a pop filter do?' },
        options: [
          { tr: 'Odadaki yankıyı yok eder', en: 'Removes the echo in the room' },
          { tr: 'Patlayıcı seslerin hava darbesini yavaşlatır', en: 'Slows the air blast of plosive sounds' },
          { tr: 'Kayıt seviyesini otomatik yükseltir', en: 'Raises the recording level automatically' },
          { tr: 'Mikrofonu elektrik gürültüsünden korur', en: 'Shields the microphone from electrical noise' }
        ]
      },
      {
        id: 'q-mic-3',
        prompt: {
          tr: 'Kayıt sırasında mesafe için hangisi iyi bir alışkanlıktır?',
          en: 'Which is a good habit for distance while recording?'
        },
        options: [
          { tr: 'Her cümlede mikrofona yaklaşıp uzaklaşmak', en: 'Moving closer and further on every sentence' },
          { tr: 'Mesafeyi kayıt boyunca yaklaşık sabit tutmak', en: 'Keeping the distance roughly steady throughout' },
          { tr: 'Mikrofonu ağza değecek kadar yaklaştırmak', en: 'Putting the microphone right against the mouth' }
        ]
      }
    ]
  },
  {
    id: 'lesson-gain',
    cover: 'media/academy/lesson-gain.webp',
    courseId: SEED_COURSE_ID,
    order: 3,
    title: { tr: 'Kazanç ayarı ve kırpılma', en: 'Gain setting and clipping' },
    minutes: 8,
    hasQuiz: true,
    body: {
      tr: paragraphs(
        'Kazanç (gain), mikrofon sinyalinin kayıt cihazına girmeden önce ne kadar yükseltildiğini belirler. Çok düşükse kayıt fısıltı gibi çıkar ve sonradan yükseltince gürültü de yükselir. Çok yüksekse ses kırpılır.',
        '![Ses seviyesi göstergesi](media/academy/lesson-gain.webp)',
        'Kırpılma (clipping), sinyalin dijital sistemin taşıyabileceği en yüksek seviyeyi (0 dBFS) aşmasıyla oluşur. Tepeler kesilir, ses çatlak ve bozuk duyulur. Kırpılmış bir kaydı sonradan gerçekten onarmak genellikle mümkün değildir.',
        "Yaygın bir pratik, en yüksek tepeleri 0 dBFS'in belirgin biçimde altında bırakmaktır. Kabaca -12 ile -6 dBFS arası birçok kayıt için rahat bir aralıktır. Böylece beklenmedik yüksek bir kelimeye de pay kalır.",
        "Ayarlamak için:\n- Söyleyeceğin en yüksek sesli bölümü dene (gülmek ya da vurgu gibi).\n- Kayıt ölçerine bak ve gain'i tepeler hedef aralıkta kalacak şekilde ayarla.\n- Kayıt sırasında ölçeri izle; kırmızıya yaklaşırsan gain'i düşür ve baştan al."
      ),
      en: paragraphs(
        'Gain sets how much the microphone signal is boosted before it reaches the recorder. If it is too low, the recording is faint, and boosting it later raises the noise too. If it is too high, the sound clips.',
        '![A level meter](media/academy/lesson-gain.webp)',
        'Clipping happens when the signal goes past the highest level a digital system can hold (0 dBFS). The peaks are cut off and the sound becomes harsh and distorted. A clipped recording usually cannot be truly repaired afterwards.',
        'A common practice is to keep the loudest peaks clearly below 0 dBFS. Roughly -12 to -6 dBFS is a comfortable range for many recordings. That leaves room for an unexpectedly loud word.',
        'To set it:\n- Try the loudest part of what you will say (a laugh or an emphasis).\n- Watch the meter and set the gain so the peaks stay in the target range.\n- Keep an eye on the meter while recording; if it gets near red, lower the gain and take it again.'
      )
    },
    quiz: [
      {
        id: 'q-gain-1',
        prompt: { tr: 'Kırpılma (clipping) nedir?', en: 'What is clipping?' },
        options: [
          { tr: "Sinyalin 0 dBFS'i aşıp tepelerin kesilmesi", en: 'The signal passing 0 dBFS and the peaks being cut off' },
          { tr: 'Kaydın sondan kısaltılması', en: 'Trimming the end of the recording' },
          { tr: 'Odadaki yankının kayda karışması', en: 'Room echo getting into the recording' }
        ]
      },
      {
        id: 'q-gain-2',
        prompt: {
          tr: 'Tepe seviyesi için yaygın bir hedef aralık hangisidir?',
          en: 'Which is a common target range for peak level?'
        },
        options: [
          { tr: "Tam 0 dBFS'e dayanmak", en: 'Touching exactly 0 dBFS' },
          { tr: 'Kabaca -12 ile -6 dBFS arası', en: 'Roughly -12 to -6 dBFS' },
          { tr: '-60 dBFS civarı', en: 'Around -60 dBFS' },
          { tr: 'Seviyenin önemi yoktur', en: 'Level does not matter' }
        ]
      },
      {
        id: 'q-gain-3',
        prompt: { tr: 'Kırpılmış bir kayıt hakkında hangisi doğrudur?', en: 'What is true about a clipped recording?' },
        options: [
          { tr: 'Genellikle sonradan tam olarak onarılamaz', en: 'It usually cannot be fully repaired afterwards' },
          { tr: 'Sesi küçültünce bozulma kaybolur', en: 'Turning it down removes the distortion' },
          { tr: 'Bu bir sorun değil, normaldir', en: 'It is normal and not a problem' }
        ]
      }
    ]
  },
  {
    id: 'lesson-delivery',
    cover: 'media/academy/lesson-delivery.webp',
    courseId: SEED_COURSE_ID,
    order: 4,
    title: { tr: 'Teslim dosyası', en: 'The delivery file' },
    minutes: 6,
    hasQuiz: true,
    body: {
      tr: paragraphs(
        'Kaydı bir başkasına (editör, yapımcı ya da müşteri) teslim ederken yaygın bir pratik, sıkıştırılmamış bir WAV dosyası vermektir. Birçok iş akışında 48 kHz örnekleme hızı, 24 bit derinlik ve tek kanal (mono) kabul gören bir ayardır. Tek mikrofonla konuşma kaydı yapıyorsan mono yeterlidir.',
        '![Düzenleme programında tek kanallı bir ses dalgası](media/academy/lesson-delivery.webp)',
        'Mümkünse ham, işlenmemiş kaydı teslim et. Gürültü giderme, sıkıştırma, eşitleme ya da normalize etme gibi işlemleri uygularsan, kaydı alan kişi bunları geri alamaz. İşleme kararı genellikle sonraki aşamaya bırakılır.',
        'Teslimden önce:\n- Kaydı baştan sona bir kez kulaklıkla dinle.\n- Dosyaya anlaşılır bir ad ver (örneğin proje_adi_bolum_01.wav).\n- Teslim biçimi için karşı tarafın isteklerini önceden sor; bazen farklı bir biçim isteyebilirler.'
      ),
      en: paragraphs(
        'When you hand a recording to someone else (an editor, a producer or a client), a common practice is to deliver an uncompressed WAV file. For many workflows, 48 kHz sample rate, 24-bit depth and a single channel (mono) is an accepted setting. If you record speech with one microphone, mono is enough.',
        '![A single-channel waveform in an audio editor](media/academy/lesson-delivery.webp)',
        'If possible, deliver the raw, unprocessed recording. If you apply noise reduction, compression, EQ or normalising, the person receiving it cannot undo that. The processing decisions are usually left to the next stage.',
        'Before delivering:\n- Listen to the whole recording once on headphones.\n- Give the file a clear name (for example project_name_part_01.wav).\n- Ask in advance what the other side wants; sometimes they ask for a different format.'
      )
    },
    quiz: [
      {
        id: 'q-delivery-1',
        prompt: { tr: 'Yaygın bir teslim biçimi hangisidir?', en: 'Which is a common delivery format?' },
        options: [
          { tr: 'WAV, 48 kHz, 24 bit, mono', en: 'WAV, 48 kHz, 24-bit, mono' },
          { tr: 'Düşük bit hızlı sıkıştırılmış dosya', en: 'A low-bitrate compressed file' },
          { tr: 'Ekran kaydından alınan ses', en: 'Audio taken from a screen recording' }
        ]
      },
      {
        id: 'q-delivery-2',
        prompt: { tr: 'Neden işlenmemiş ham kayıt teslim edilir?', en: 'Why deliver the raw, unprocessed recording?' },
        options: [
          { tr: 'Dosya daha küçük olduğu için', en: 'Because the file is smaller' },
          { tr: 'Uygulanan işlemler sonradan geri alınamayabilir', en: 'Applied processing may not be undoable later' },
          { tr: 'Ham kayıt her zaman daha iyi duyulur', en: 'Raw audio always sounds better' }
        ]
      },
      {
        id: 'q-delivery-3',
        prompt: { tr: 'Teslimden önce hangisi iyi bir adımdır?', en: 'Which is a good step before delivering?' },
        options: [
          { tr: 'Kaydı hiç dinlemeden göndermek', en: 'Sending it without listening' },
          { tr: 'Kaydı baştan sona kulaklıkla dinlemek', en: 'Listening to the whole recording on headphones' },
          { tr: 'Dosya adını rastgele bırakmak', en: 'Leaving the file name random' },
          { tr: 'Tüm efektleri son anda eklemek', en: 'Adding every effect at the last moment' }
        ]
      }
    ]
  }
]

for (const course of SEED_COURSES) {
  const lessons = SEED_LESSONS.filter((l) => l.courseId === course.id)
  course.lessonCount = lessons.length
  course.minutes = lessons.reduce((sum, l) => sum + l.minutes, 0)
}

/** Right answer (option index) for each question, in question order. Never part of a QuizQuestion. */
export const seedAnswers: Record<string, number[]> = {
  'lesson-mic': [0, 1, 1],
  'lesson-gain': [0, 1, 0],
  'lesson-delivery': [0, 1, 1]
}
