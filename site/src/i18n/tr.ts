import type { FindingId } from '../features/academy/audio'
import type { Rank } from '../features/xp/level'
import type { XpKind } from '../features/xp/types'
import type { Messages } from './en'

// Türkçe arayüz metinleri. en.ts ile aynı anahtarları taşımak zorunda;
// eksik bir anahtar olursa TypeScript hata verir.

const lower = (s: string) => s.toLocaleLowerCase('tr')

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`

export const tr: Messages = {
  locale: 'tr',

  lang: {
    label: 'Dil',
    names: { en: 'English', tr: 'Türkçe' }
  },

  content: {
    loading: 'İstasyon verileri yükleniyor…',
    error: 'İstasyon verileri yüklenemedi. Bağlantını kontrol edip tekrar dene.',
    retry: 'Tekrar dene'
  },

  cover: { noFeed: 'Görüntü yok' },

  genres: {
    Action: 'Aksiyon',
    Adventure: 'Macera',
    RPG: 'Rol yapma',
    Shooter: 'Nişancı',
    Strategy: 'Strateji',
    Puzzle: 'Bulmaca',
    Racing: 'Yarış',
    Sports: 'Spor',
    Simulation: 'Simülasyon',
    Platformer: 'Platform',
    Fighting: 'Dövüş',
    Casual: 'Gündelik',
    Indie: 'Bağımsız',
    Family: 'Aile',
    'Board Games': 'Kutu oyunu',
    Card: 'Kart',
    Educational: 'Eğitici',
    'Massively Multiplayer': 'Çok oyunculu',
    Farming: 'Çiftçilik',
    'Open world': 'Açık dünya',
    Detective: 'Dedektif',
    'Co-op': 'Ortak oyun',
    'Action-adventure': 'Aksiyon-macera',
    Survival: 'Hayatta kalma',
    Horror: 'Korku',
    'Social deduction': 'Sosyal çıkarım',
    'Turn-based': 'Sıra tabanlı',
    Exploration: 'Keşif',
    'Visual novel': 'Görsel roman',
    'Action RPG': 'Aksiyon rol yapma'
  },

  nav: {
    label: 'Ana menü',
    home: 'Ana sayfa',
    wizard: 'Oyun Sihirbazı',
    forum: 'Forum',
    trivia: 'Trivia',
    academy: 'Akademi',
    homeAria: 'HasarMedya ana sayfa',
    skip: 'İçeriğe geç'
  },

  station: {
    sectors: {
      home: 'Köprü',
      wizard: 'Navigasyon',
      forum: 'Ortak alan',
      trivia: 'Simülasyon',
      academy: 'Eğitim güvertesi',
      admin: 'Kontrol odası',
      works: 'Arşiv',
      profile: 'Profilim',
      privacy: 'Gizlilik',
      lost: 'Haritasız'
    },
    clock: (zone: string) => `Yerel saat (${zone})`,
    depth: 'Derinlik',
    signal: 'Sinyal',
    boot: {
      title: 'Hasar İstasyonu',
      lines: ['Kenetlenme isteği onaylandı', 'Hava kilidi basınçlandırılıyor', 'İletişim dizisi çevrimiçi', 'Ses kanalları açık'],
      ok: 'TAMAM',
      welcome: 'Gemiye hoş geldin.',
      skip: 'Geç'
    }
  },

  controls: {
    soundOn: 'Arayüz seslerini kapat',
    soundOff: 'Arayüz seslerini aç',
    sounds: 'Arayüz sesleri',
    motionOn: 'Animasyonları kapat',
    motionOff: 'Animasyonları aç',
    motion: 'Animasyonlar',
    volume: 'Ses düzeyi',
    openCrew: 'Mürettebat panelini aç',
    signIn: 'Giriş yap'
  },

  xp: {
    title: 'Deneyim',
    level: (n: number) => `Sv ${n}`,
    total: (xp: number) => `${xp} XP`,
    progress: (current: number, needed: number) => `${current} / ${needed} XP`,
    badgeLabel: (title: string, level: number, xp: number) => `${title}, seviye ${level}, toplam ${xp} XP`,
    nextRank: (levels: number, title: string) => `${title} rütbesine ${levels} seviye`,
    topRank: 'En yüksek rütbeye ulaştın',
    recent: 'Son hareketler',
    noRecent: 'Henüz puanın yok. Bir ders bitir ya da foruma yanıt yaz.',
    gained: (amount: number, kind: string) => `+${amount} XP · ${kind}`,
    levelUp: (level: number) => `Seviye atladın! Artık ${level}. seviyedesin.`,
    rankUp: (level: number, title: string) => `Seviye atladın! ${level}. seviye ve yeni rütben: ${title}.`,
    ranks: {
      E: 'Stajyer',
      D: 'Teknisyen',
      C: 'Operatör',
      B: 'Uzman',
      A: 'Kıdemli Subay',
      S: 'İstasyon Komutanı'
    } as Record<Rank, string>,
    kinds: {
      lesson: 'Ders bitti',
      quiz: 'Sınav geçildi',
      course: 'Kurs bitti',
      thread: 'Konu açıldı',
      reply: 'Yanıt yazıldı',
      trivia: 'Bilgi yarışması',
      daily: 'Günlük ziyaret',
      streak: '7 günlük seri',
      wizard: 'Oyun sihirbazı',
      check: 'Kayıt kontrolü',
      profile: 'Profil tamamlandı'
    } as Record<XpKind, string>
  },

  banners: {
    title: 'Arka plan',
    hint: 'Kimlik kartının arkasında ve kurs sayfalarında görünür.',
    none: 'Yok',
    saved: 'Arka plan güncellendi.',
    names: {
      studio: 'Stüdyo',
      booth: 'Kabin',
      console: 'Konsol',
      nebula: 'Bulutsu',
      corridor: 'Koridor',
      waveform: 'Dalga'
    },
    admin: {
      label: 'Kart arka planı',
      hint: 'Hazır birini seç, ya da görsel yükle veya adres yapıştır. Boş bırakırsan kart düz kalır.',
      ready: 'Hazır arka planlar',
      own: 'Kendi görselin'
    }
  },

  auth: {
    discord: 'Discord ile devam et',
    google: 'Google ile devam et',
    emailLabel: 'E-posta adresi',
    emailPlaceholder: 'sen@ornek.com',
    sendLink: 'Giriş bağlantısı gönder',
    sending: 'Gönderiliyor…',
    opening: (name: string) => `${name} açılıyor…`,
    sentTitle: 'Gelen kutunu kontrol et',
    sentBody: (email: string) =>
      `${email} adresine bir giriş bağlantısı gönderdik. Bağlantıyı bu tarayıcıda aç; tek kullanımlık ve kısa sürede geçersiz olur. Gelmezse gereksiz klasörüne de bak.`,
    resend: 'Yeniden gönder',
    resendIn: (seconds: number) => `${seconds} sn sonra yeniden gönder`,
    otherEmail: 'Başka adres kullan',
    note: 'Şifre yok. Hesabından bir ad ve avatar tutarız (Discord’dan ayrıca kullanıcı ID’si). E-postan giriş servisimizde kalır, sitede hiçbir yerde gösterilmez.',
    privacy: 'Gizlilik',
    errors: {
      'invalid-email': 'Bu bir e-posta adresine benzemiyor.',
      'provider-disabled': 'Bu giriş yolu henüz açık değil. Başka birini dene.',
      'rate-limited': 'Çok fazla deneme. Birkaç dakika bekleyip tekrar dene.',
      network: 'Giriş servisi yanıt vermedi. Bağlantını kontrol edip tekrar dene.',
      failed: 'Giriş başlatılamadı. Tekrar dene.'
    }
  },

  crew: {
    title: 'Mürettebat paneli',
    close: 'Mürettebat panelini kapat',
    identity: 'Kimlik',
    rename: {
      open: 'Kullanıcı adını değiştir',
      label: 'Yeni kullanıcı adı',
      hint: '3-24 karakter: harf, rakam, alt çizgi, nokta, tire. Türkçe harf ve boşluk olmaz.',
      save: 'Kaydet',
      done: (name: string) => `Kullanıcı adın artık @${name}.`
    },
    via: { discord: 'Discord', callsign: 'Takma ad', google: 'Google', email: 'E-posta' },
    signOut: 'Çıkış yap',
    signedOutTitle: 'Giriş yapmadın',
    signedOutBody: {
      discord: 'Forumda yazmak için Discord, Google ya da e-posta bağlantısıyla giriş yap. Hatırlanacak şifre yok.',
      callsign: 'Forumda yazmak için giriş yap. Bu demoda profilin sadece bu tarayıcıda kalır.'
    },
    checking: 'Giriş durumun kontrol ediliyor…',
    discordSignIn: 'Discord ile giriş yap',
    redirecting: 'Discord açılıyor…',
    discordNote: 'Sadece Discord adını, avatarını ve kullanıcı ID’ni alıyoruz. Discord e-postanı giriş servisimizle paylaşır; hiçbir yerde gösterilmez.',
    discordSetup: 'Demo modu: Discord girişi Supabase bağlanınca açılır (README → Forum ve Discord).',
    signInErrors: {
      denied: 'Giriş iptal edildi.',
      failed: 'Giriş tamamlanmadı. Tekrar dene.',
      expired: 'Bu giriş bağlantısının süresi dolmuş ya da zaten kullanılmış. Yenisini iste.'
    },
    callsignLabel: 'Bir takma ad seç',
    callsignPlaceholder: 'ör. GeceVardiyası',
    callsignSubmit: 'Katıl',
    record: 'Kayıtların',
    triviaBest: 'Trivia rekoru',
    threads: 'Açtığın konular',
    replies: 'Yanıtlar',
    settings: 'Ayarlar',
    account: 'Hesap',
    dataNote: {
      discord:
        'Profilinde herkese açık bir ad ve avatar durur; Discord’dan geldiysen ayrıca Discord ID’n (başkalarına gösterilmez). E-postan giriş servisimizde kalır, profilinde yer almaz. Hesabı silersen hepsi kalkar; yazıların "eski üye" imzasıyla kalır.',
      callsign: 'Demo profilin sadece bu tarayıcıda. Silersen yazıların "eski üye" imzasıyla kalır.'
    },
    deleteAccount: 'Hesabımı sil',
    deleteConfirm: 'Hesabın silinsin mi? Bu geri alınamaz.',
    deleteYes: 'Evet, sil',
    deleted: 'Hesabın silindi.',
    signedIn: (name: string) => `${name} olarak giriş yapıldı.`,
    signedOut: 'Çıkış yapıldı.'
  },

  works: {
    open: 'İşlerimiz',
    seeAll: 'İşlerimize bak',
    archive: 'Arşiv',
    title: 'İşlerimiz',
    lead: 'Ekibin dublaj, indie oyun, lokalizasyon ve ses işleri.',
    filter: 'Göster',
    all: 'Tümü',
    categories: {
      dubbing: 'Dublaj',
      games: 'İndie oyunlar',
      localization: 'Lokalizasyon',
      audio: 'Ses ve podcast',
      writing: 'Yazı'
    },
    prev: 'Önceki',
    next: 'Sonraki',
    view: 'Aç',
    featured: 'Öne çıkan',
    empty: 'Burada henüz bir şey yok.',
    close: 'Kapat'
  },

  voice: {
    charging: 'Kanal açılıyor…',
    open: 'Ekipten bir ses dinle',
    incoming: 'Gelen yayın',
    close: 'Kanalı kapat',
    station: 'Hasar İstasyonu',
    stationRole: 'İstasyon sesi',
    greeting: 'Burası Hasar İstasyonu. Kanal açık. Gemiye hoş geldin, yolcu.',
    play: 'Oynat',
    replay: 'Tekrar oynat',
    another: 'Başka bir ses',
    onAir: 'Yayında'
  },

  eva: {
    dataLoading: 'Bir saniye, istasyon verileri hâlâ yükleniyor. Gelir gelmez cevaplayacağım.',
    dataError: 'İstasyon verilerini yükleyemedim, o yüzden henüz cevap veremiyorum. Bağlantını kontrol edip tekrar dene.',
    answerError: 'Buna bakarken bir şeyler ters gitti. İstersen ekibe yazabilirsin.',
    ask: (name: string) => `${name} ile konuş`,
    close: 'Sohbeti kapat',
    subtitle: 'İstasyon asistanı',
    placeholder: 'Bir soru yaz…',
    send: 'Gönder',
    log: 'Sohbet',
    thinking: 'Düşünüyor…',
    you: 'Sen',
    voiceOn: 'Sesi kapat',
    voiceOff: 'Cevapları sesli oku',
    clear: 'Yeni sohbet',
    stop: 'Durdur',
    // Geri bildirim ve anonim soru kaydı bildirimi
    rate: 'Bu cevap işine yaradı mı?',
    rateUp: 'Evet, bu cevap işime yaradı',
    rateDown: 'Hayır, bu cevap işime yaramadı',
    rated: 'Geri bildirimin için teşekkürler.',
    privacyNote: 'Sorular, cevapları iyileştirmek için anonim olarak (kişisel veriler silinir) en fazla 90 gün saklanır.',
    modeQuick: 'Hızlı cevaplar',
    modeModel: 'Yapay zekâ modeli',
    modeHint: {
      quick: 'Sitenin kendi bilgilerinden anında cevap. İnternetsiz de çalışır.',
      model: 'Tarayıcında çalışan açık kaynak bir dil modeli. Cevabı senin cihazında yazar. Yapay zekâ sunucusu kullanılamadığı için sunuluyor.'
    },
    // Sunucudaki yapay zekâ cevapları (Groq)
    aiOn: 'Yapay zekâ cevapları açık: E.V.A, sitenin bilgisinden yararlanarak yapay zekâyla yazıyor.',
    aiOff: 'Yalnızca hızlı cevaplar. Hiçbir şey tarayıcından çıkmaz.',
    aiSwitchOff: 'Kapat',
    aiSwitchOn: 'Yapay zekâyı aç',
    aiFallback: 'Yapay zekâ şu an cevap veremedi, bu yüzden hızlı cevap gösteriliyor.',
    aiPrivacy:
      'Yapay zekâ açıkken sorun ve eşleşen site bilgileri, cevabı yazmak için Groq’a (ABD’li bir şirket) gönderilir. E-posta adresi, telefon gibi kişisel veriler önce silinir.',
    modelLoad: (size: string) => `Modeli indir (${size})`,
    modelLoadNote: 'Bir kez iner, sonra tarayıcının önbelleğinden açılır.',
    modelLoading: (pct: string) => `Model yükleniyor… ${pct}`,
    modelReady: (device: string) => `Model hazır (${device === 'webgpu' ? 'ekran kartı' : 'işlemci, daha yavaş'}).`,
    modelFailed: 'Model yüklenemedi. Hızlı cevaplar çalışmaya devam ediyor.',
    modelSlow: 'Bu tarayıcıda WebGPU yok; model işlemcide çalışır ve yavaş cevap verir.',
    semanticLoading: (pct: string) => `Akıllı arama yükleniyor… ${pct}`,
    semanticReady: 'Akıllı arama hazır.',
    semanticFailed: 'Akıllı arama yüklenemedi. Kelime araması çalışmaya devam ediyor.',
    sourceLabel: {
      intent: 'Hızlı cevap',
      faq: 'SSS’den',
      knowledge: 'Siteden',
      fallback: 'Emin değil',
      model: 'Yapay zekâ · deneysel',
      ai: 'E.V.A · yapay zekâ'
    } as Record<string, string>,
    hello: 'Merhaba! Sana nasıl yardımcı olabilirim?',
    welcome: 'Rica ederim. Başka bir şey var mı?',
    fine: 'İyiyim, sorduğun için sağ ol. Sana nasıl yardımcı olabilirim?',
    capabilities: (name: string) =>
      `Ben ${name}. Ekibin neler yaptığını, dublaj ya da çeviri siparişinin nasıl verildiğini, fiyat ve süre konusunu, forum ve giriş işlerini anlatabilir, oyun önerebilirim. Şunlardan birini dene:`,
    gamesIntro: 'Ekibin seçtiği oyunlardan birkaçı:',
    botAnswer: (name: string) =>
      `Ben ${name}, bir botum, insan değilim. Sitenin bildiklerinden cevap veririm; bilemediğimde ekipten gerçek bir insan sana döner.`,
    okay: 'Güzel. Ekip, site ya da oyunlarla ilgili başka bir şey sorabilirsin.',
    fallbackTry: 'Şunlar gibi bir şey sorabilirsin:',
    bye: 'İstasyonda görüşürüz.',
    identity: (name: string) =>
      `Ben ${name}, istasyonun asistanıyım. Ekibin hizmetleri, site, forum ve oyunlarla ilgili soruları cevaplarım. Yardım edemediğimde seni bir insana yönlendiririm.`,
    contact: (email: string) => `Ekibe ${email} adresinden yazabilirsin. Her mesajı bir insan okur.`,
    contactNoEmail: 'Ekip henüz bir iletişim adresi girmedi. Onlara forumdan ulaşabilirsin.',
    servicesIntro: 'Ekibin yaptıkları:',
    crewIntro: (name: string) => `${name} ekibi:`,
    crewLine: (name: string, role: string, fields: string) => `${name}, ${lower(role)}. ${fields}.`,
    worksIntro: 'Ekibin geçmiş işleri, türlerine göre “İşlerimiz” penceresinde.',
    triviaIntro: 'Trivia; oyunlar, seslendirme ve stüdyo üzerine kısa bir bilgi yarışması.',
    forumIntro: 'Forum; seslendirmenlerin, yazarların ve oyuncuların konuştuğu yer. Yazmak için Discord ile giriş yap.',
    maybe: 'Sanırım bunu soruyorsun:',
    fallback: 'Bunun cevabı bende henüz yok. Ekibe yazabilirsin, bir insan sana dönüş yapar.',
    writeEmail: 'Ekibe yaz',
    handoffSubject: 'Web sitesinden soru',
    handoffBody: 'Merhaba, sitede E.V.A ile konuştum ve bir sorum var:',
    open: 'Aç',
    seeWorks: 'İşlerimizi gör',
    openWizard: 'Oyun sihirbazını aç',
    openTrivia: 'Trivia oyna',
    openForum: 'Foruma git',
    language: 'Turkish'
  },

  // E.V.A'nın giriş yapmış üyeyi tanıması (hepsi tarayıcıda hesaplanır).
  evaMember: {
    signIn:
      'Bunu yapabilmem için giriş yapmış olman gerekiyor. Sağ üstteki mürettebat panelinden giriş yapabilirsin. İlerlemen, ders önerilerin ve son kayıt kontrolün yalnızca bu tarayıcıda okunur.',
    greeting: (name: string, level: number, rank: string) => `Merhaba ${name}, Sv ${level} · ${rank}.`,
    nextLesson: (title: string) => `Sıradaki dersin: ${title}.`,
    chips: {
      recording: 'Ses kaydım nasıl olmuş?',
      learn: 'Bana ders öner',
      games: 'Bana oyun öner',
      lists: 'Listemde neler var?'
    },
    profile: {
      label: 'E.V.A profilimi kullanabilir',
      hintOff: 'Kapalı: seviyen ve ilerlemen yalnızca tarayıcındaki yerel yanıtlarda kullanılır. Yapay zekâya senin hakkında hiçbir şey gitmez.',
      hintOn: 'Açık: yapay zekâ yanıtlarına seviyen, kurs ilerlemen ve son kayıt kontrolünün özeti de eklenir (yalnızca sayılar, ses asla).'
    },
    offer: {
      text: 'Yapay zekâ yanıtlarında da seviyeni, ilerlemeni ve son kontrol özetini kullanmamı ister misin? Bunu istediğin zaman değiştirebilirsin.',
      yes: 'Evet, kullan',
      no: 'Şimdi değil',
      accepted: 'Tamam. Yapay zekâ yanıtları artık profil özetini kullanabilir.',
      declined: 'Peki. Profilin tarayıcında kalıyor.'
    },
    openLesson: (title: string) => `Aç: ${title}`,
    openCourse: (title: string) => `Kurs: ${title}`,
    recording: {
      intro: 'Sesi dinleyemem, ama son kayıt kontrolünün teknik ölçümlerine bakabilirim.',
      none: 'Henüz bir kayıt kontrolü yapmadın. Oradan bir dosya seç, sayıları birlikte inceleyelim.',
      private: 'Dosya tarayıcından çıkmaz.',
      measures: (p: { date: string; seconds: string; channels: string; peak: string; rms: string; noise: string; clipping: string }) =>
        `Son kontrol ${p.date} tarihinde: ${p.seconds} sn, ${p.channels}, tepe ${p.peak}, ortalama seviye (RMS) ${p.rms}, taban gürültüsü ${p.noise}, kırpılma ${p.clipping}.`,
      fine: 'Kurallar bu sayılarda düzeltilecek bir şey bulmadı.',
      problems: 'Kuralların bulduğu sonuçlar:',
      scope: 'Bu yalnızca kayıt tekniği. Oyunculuk, tonlama ya da seslendirme hakkında bir şey söylemez.',
      stale: (days: number) => `Bu kontrol ${days} günlük. Yeniden kayıt aldıysan yeni bir kontrol yap.`,
      openCheck: 'Kayıt kontrolünü aç',
      mono: 'mono',
      stereo: 'stereo',
      multi: (n: number) => `${n} kanal`
    },
    progress: {
      status: (level: number, rank: string, xp: number, toNext: number) =>
        `Seviyen ${level}, rütben ${rank} (${xp} XP). Sonraki seviyeye ${toNext} XP kaldı.`,
      academyLoading: 'Kurs ilerlemeni henüz okumadım. Biraz sonra tekrar sor.',
      openAcademy: 'Akademi’yi aç',
      nothingStarted: 'Yarım kalan bir dersin yok.',
      suggestions: 'Sana uygun kurslar:',
      none: 'Şu an önerecek yeni bir kurs yok.'
    },
    games: {
      prefs: 'Oyun sihirbazındaki cevaplarına göre:',
      mix: 'Şimdilik genel bir seçki:',
      tryWizard: 'Oyun sihirbazını yanıtlarsan zevkine göre seçebilirim.',
      marksHint: 'Oynamak istiyorum, oynadım ya da ilgimi çekmedi diye işaretle, buna göre ayarlarım.',
      empty: 'Şu an önerecek oyun yok. Hepsini işaretlemiş olabilirsin.'
    },
    lists: {
      want: 'Oynamak istediğin oyunlar:',
      played: 'Oynadığın oyunlar:',
      interested: 'İlgilendiğin kurslar:',
      taken: 'Başladığın kurslar:',
      progress: (done: number, total: number) => `${total} dersten ${done}`,
      academyLoading: 'Kurs ilerlemen hâlâ yükleniyor.',
      empty: 'Listelerin boş. Oyunları ve kursları işaretle, burada görünsünler.',
      open: 'Profilimi aç'
    }
  },

  recommend: {
    title: 'Sana özel',
    nextTitle: 'Sıradaki dersin',
    coursesTitle: 'Sana uygun kurslar',
    gamesTitle: 'Oyun önerileri',
    signedOut: 'Sana uygun ders ve oyun önerileri için sağ üstteki mürettebat panelinden giriş yap.',
    loading: 'İlerlemene bakıyorum…',
    noNext: 'Yarım kalan bir ders yok. Başlamak için aşağıdan bir kurs seç.',
    noCourses: 'Şu an önerecek yeni bir kurs yok.',
    noGames: 'Şu an önerecek oyun yok.',
    openLesson: 'Dersi aç',
    openCourse: 'Kursu aç',
    continueCourse: (done: number, total: number) => `${total} dersten ${done} tamam`,
    lessonCount: (n: number) => `${n} ders`,
    levels: { beginner: 'Başlangıç', intermediate: 'Orta', advanced: 'İleri' } as Record<string, string>,
    reasons: {
      continue: 'yarıda bıraktığın kurs',
      check: 'son kayıt kontrolüne uygun',
      level: 'rütbene uygun',
      new: 'henüz başlamadın'
    },
    basisPrefs: 'Oyun sihirbazındaki cevaplarına göre seçildi.',
    basisMix: 'Genel bir seçki.',
    tryWizard: 'Zevkine göre öneri için oyun sihirbazını yanıtla.',
    wizardCta: 'Oyun sihirbazını aç',
    fit: (score: number) => `%${score} uyum`
  },

  library: {
    degraded: 'İşaretlerin şimdilik bu tarayıcıda saklanıyor: üye listesi sunucuda henüz kurulu değil.',
    saveFailed: 'Kaydedilemedi. Tekrar dene.',
    marks: {
      want: 'Oynamak istiyorum',
      played: 'Oynadım',
      not_interested: 'İlgimi çekmedi'
    } as Record<string, string>,
    marksFor: (name: string) => `${name} için işaretlerin`,
    bookmark: { add: 'İlgileniyorum', on: 'İlgileniyorum ✓' },
    lists: {
      title: 'Listelerim',
      signedOut: 'Listelerini saklamak için sağ üstteki mürettebat panelinden giriş yap.',
      tabs: { want: 'Oynamak istediklerim', played: 'Oynadıklarım', courses: 'İlgilendiğim kurslar', taken: 'Aldığım dersler' },
      empty: {
        want: 'Henüz oyun yok. Bir oyunda “Oynamak istiyorum” düğmesini kullan.',
        played: 'Henüz oyun yok. Bir oyunda “Oynadım” düğmesini kullan.',
        courses: 'Henüz kurs yok. Bir kursta “İlgileniyorum” düğmesini kullan.',
        taken: 'Henüz bir derse başlamadın.'
      },
      remove: 'Kaldır',
      undo: 'Geri al',
      open: 'Aç',
      notInterested: { title: 'İlgimi çekmeyen oyunlar', hint: 'Bunlar sana bir daha önerilmez. Geri alırsan yeniden önerilebilir.' },
      loading: 'Yükleniyor…',
      lessonsDone: (done: number, total: number) => `${total} dersten ${done}`,
      finished: 'Bitti',
      started: 'Devam ediyor'
    }
  },

  home: {
    lead: 'Bir dublaj ekibinin imza sitesi olarak başladı. Şimdi sesle, hikâyeyle ve oyunla uğraşan herkesin buluştuğu bir atölye.',
    joinForum: 'Foruma katıl',
    findGame: 'Bana oyun öner',
    listen: 'Ekibi dinle',
    stop: 'Durdur',
    workshop: 'Atölye',
    workshopIntro: 'Üç bölme. İçine bakmak için birinin üzerine gel.',
    workshopIntroTouch: 'Üç bölme; her biri istasyonun başka bir bölümüne açılıyor.',
    bays: {
      wizard: {
        title: 'Oyun Sihirbazı',
        body: 'Beş soru; ruh haline, vaktine ve platformuna uyan üç oyun.',
        stat: (n: number) => `${n} oyun kayıtlı`,
        moods: 'Seçebileceğin ruh halleri',
        cta: 'Sihirbazı başlat'
      },
      forum: {
        title: 'Forum',
        body: 'Seslendirme, ses tekniği, yazarlık, çeviri. İşini bilenlerle aynı masada.',
        stat: (n: number) => `${n} konu`,
        latest: 'Son konular',
        cta: 'Foruma git'
      },
      trivia: {
        title: 'Trivia',
        body: 'Oyun, seslendirme ve stüdyo üzerine hızlı bir tur. Günün sorusuyla başla.',
        stat: (n: number) => `${n} soru`,
        daily: 'Günün sorusu',
        right: 'Doğru.',
        answer: (a: string) => `Doğrusu: ${a}.`,
        cta: 'Turu başlat'
      }
    },
    crew: 'Ekip',
    crewIntro: 'Mikrofonun arkasındaki sesler.',
    voice: 'Ses rengi',
    fields: 'Alanlar',
    services: 'Hizmetler',
    servicesIntro: 'Ekibin profesyonel işleri. Bir proje için',
    writeUs: 'bize yaz',
    academyTitle: 'Akademi’de öğren',
    academyBody: 'İşini bilenlerden kısa dersler. Dersleri oku, sınavları çöz, ilerlemen kayıtlı kalsın.',
    academyOpen: 'Dersleri gör',
    academyCta: 'Eğitmen olarak başvur'
  },

  wizard: {
    title: 'Oyun Sihirbazı',
    lead: (n: number) => `${n} soru. Sonunda ruh haline, vaktine ve platformuna uyan üç oyun.`,
    count: (i: number, n: number) => `Soru ${i} / ${n}`,
    back: 'Geri',
    next: 'İleri',
    skip: 'Atla',
    show: 'Önerileri göster',
    steps: {
      platforms: { q: 'Hangi platformlarda oynuyorsun?', hint: 'Birden fazla seçebilirsin. Hiçbirini seçmezsen hepsine bakarız.' },
      moods: { q: 'Bu akşam ne hissetmek istiyorsun?', hint: 'En fazla iki tane seç.' },
      session: { q: 'Ne kadar vaktin var?', hint: 'Tek bir oturum için düşün.' },
      difficulty: { q: 'Ne kadar zorlanmak istersin?', hint: 'Dürüst ol, kimse bakmıyor.' },
      players: { q: 'Kiminle oynayacaksın?', hint: 'Ortak oyun da sayılır.' },
      turkish: { q: 'Türkçe desteği şart mı?', hint: 'Dublaj ya da altyazı.' }
    },
    platforms: {
      pc: 'PC',
      playstation: 'PlayStation',
      xbox: 'Xbox',
      switch: 'Nintendo Switch',
      mobile: 'Mobil'
    },
    moods: {
      action: 'Adrenalin',
      story: 'Bir hikâyeye kapılmak',
      explore: 'Keşfetmek',
      chill: 'Kafa dinlemek',
      brain: 'Beynimi çalıştırmak',
      horror: 'Gerilim ve korku',
      social: 'Arkadaşlarla gülmek'
    },
    sessions: { short: 'Yarım saat', medium: 'Bir iki saat', long: 'Bütün gece' },
    difficulties: { 1: 'Rahat', 2: 'Dengeli', 3: 'Zorlayıcı' },
    players: { solo: 'Tek başıma', group: 'Arkadaşlarla', any: 'Fark etmez' },
    turkish: { required: 'Evet, şart', any: 'Fark etmez' },
    fit: (n: number) => `%${n} uyum`,
    fitTitle: 'Cevaplarına ne kadar uyuyor',
    reasons: {
      moods: (list: string) => `${list.charAt(0).toLocaleUpperCase('tr')}${list.slice(1)} istedin; tam bunu veriyor.`,
      session: {
        short: 'Yarım saatlik bir oturuma sığıyor.',
        medium: 'Bir iki saatlik bir akşama tam oturuyor.',
        long: 'Uzun bir gece için yeterince derin.'
      },
      difficulty: (label: string) => `Zorluk istediğin gibi: ${lower(label)}.`,
      group: 'Arkadaşlarla oynanabiliyor.',
      dub: 'Türkçe dublajı var.'
    },
    and: 've',
    onRawg: 'RAWG’de incele',
    noMatchTitle: 'Bu platformlarda eşleşme yok',
    noMatch: 'Kayıtlı oyunların hiçbiri seçtiğin platformlarda çalışmıyor. Bir platform daha ekleyip tekrar dene.',
    changePlatforms: 'Platformları değiştir',
    again: 'Baştan başla',
    askForum: 'Foruma sor',
    footnote: (n: number) => `Öneriler Hasar ekibinin elle etiketlediği ${n} oyundan seçilir. Oyun bilgileri:`
  },

  trivia: {
    title: 'Trivia',
    lead: 'Oyun, seslendirme ve stüdyo üzerine hızlı bir tur. Hızlı cevap ek puan getirir.',
    category: 'Kategori',
    categories: { all: 'Hepsi', games: 'Oyun', voice: 'Seslendirme', studio: 'Stüdyo' },
    rules: (n: number, s: number) =>
      `En fazla ${n} soru, her biri için ${s} saniye. Doğru cevap 100 puan, kalan her saniye 5 puan daha.`,
    best: (n: number) => `Bu tarayıcıdaki rekorun: ${n} puan`,
    start: 'Turu başlat',
    count: (i: number, n: number) => `Soru ${i} / ${n}`,
    points: (n: number) => `${n} puan`,
    timeLeft: 'Kalan süre',
    right: 'Doğru.',
    wrong: 'Yanlış.',
    timeout: 'Süre doldu.',
    next: 'Sonraki soru',
    finish: 'Sonucu gör',
    summary: (right: number, total: number) => `${total} sorudan ${right} doğru.`,
    record: 'Yeni rekor!',
    recordWas: (n: number) => `Rekorun ${n} puan.`,
    again: 'Tekrar oyna',
    change: 'Kategori değiştir'
  },

  forum: {
    title: 'Forum',
    lead: 'Seslendirmenler, ses mühendisleri, yazarlar, çevirmenler ve oyuncular için zanaatkâr masası.',
    categoriesLabel: 'Kategoriler',
    latest: 'Son konular',
    threadCount: (n: number) => `${n} konu`,
    lastActivity: (when: string) => `Son hareket ${when}`,
    replies: (n: number) => `${n} yanıt`,
    pinned: 'Sabit',
    empty: 'Bu kategoride henüz konu yok. İlkini sen aç.',
    newThread: 'Yeni konu',
    signInHint: 'Konu açmak için mürettebat panelinden ya da burada giriş yap.',
    demoTitle: 'Demo modu.',
    demoBody: 'Yazdıkların sadece bu tarayıcıda saklanır ve kimse göremez. Discord hesaplarıyla ortak forum, sunucu (Supabase) bağlanınca açılır.',
    offlineTitle: 'İletişim kesildi.',
    loadFailed: 'Forum sunucusu yanıt vermedi. Bağlantını kontrol edip tekrar dene.',
    formerMember: 'Eski üye',
    hiddenTag: 'Gizli',
    rulesTitle: 'Ev kuralları',
    rules: [
      'Kişiyi değil, işi eleştir.',
      'Başkasının kaydını, metnini ya da çevirisini izinsiz paylaşma.',
      'Kişisel bilgi yok: telefon, adres, kimlik numarası; ne senin ne başkasının.',
      'Nicelik değil nitelik. Reklam ve spam yok.'
    ],
    mod: {
      tools: 'Moderasyon',
      pin: 'Konuyu sabitle',
      unpin: 'Sabitlemeyi kaldır',
      pinned: 'Konu sabitlendi.',
      unpinned: 'Sabitleme kaldırıldı.',
      hideThread: 'Konuyu gizle',
      showThread: 'Konuyu tekrar göster',
      threadHidden: 'Konu gizlendi. Artık sadece moderatörler görebilir.',
      threadShown: 'Konu tekrar görünür.',
      hidePost: 'Gizle',
      showPost: 'Tekrar göster',
      postHidden: 'Gönderi gizlendi.',
      postShown: 'Gönderi tekrar görünür.'
    },
    pii: {
      kinds: {
        email: 'bir e-posta adresi',
        phone: 'bir telefon numarası',
        iban: 'bir IBAN',
        nationalId: 'bir kimlik numarası',
        card: 'bir kart numarası'
      },
      warnTitle: 'Kişisel bilgi mi?',
      warn: (what: string) =>
        `Bu ${what} gibi görünüyor. Gönderiler herkese açık. Seninse ve paylaşmak istiyorsan devam et; başkasınınsa çıkar.`,
      blockedTitle: 'Bu gönderilemez',
      blocked: (what: string) => `İçinde ${what} var. Çıkarıp tekrar gönder.`,
      edit: 'Mesajı düzenle',
      postAnyway: 'Yine de gönder'
    },
    reset: 'Demo verisini sıfırla',
    resetConfirm: 'Yazdıkların silinecek.',
    resetYes: 'Evet, sıfırla',
    cancel: 'Vazgeç',
    roles: { admin: 'Yönetici', moderator: 'Moderatör', instructor: 'Eğitmen', member: '' },
    report: 'Bildir',
    reportReason: 'Bildirme nedeni',
    reasons: ['Spam ya da reklam', 'Hakaret veya taciz', 'Telif ihlali', 'Konu dışı'],
    reported: 'Bildirimin moderatörlere iletildi.',
    reply: 'Yanıt yaz',
    sendReply: 'Yanıtı gönder',
    replyPosted: 'Yanıt gönderildi.',
    category: 'Kategori',
    pickCategory: 'Bir kategori seç',
    threadTitle: 'Başlık',
    titlePlaceholder: 'Sorunu ya da konuyu tek cümlede anlat',
    message: 'Mesaj',
    create: 'Konuyu aç',
    errors: {
      'auth-required': 'Bunu yapmak için önce giriş yap.',
      'category-required': 'Bir kategori seç.',
      'title-short': (n: number) => `Başlık en az ${n} karakter olmalı.`,
      'title-long': (n: number) => `Başlık en fazla ${n} karakter olabilir.`,
      'body-short': (n: number) => `Mesaj en az ${n} karakter olmalı.`,
      'body-long': (n: number) => `Mesaj en fazla ${n} karakter olabilir.`,
      'name-short': (n: number) => `Takma ad en az ${n} karakter olmalı.`,
      'name-long': (n: number) => `Takma ad en fazla ${n} karakter olabilir.`,
      'name-chars': 'Sadece harf, rakam, nokta, tire ve alt çizgi kullanılabilir.',
      'name-taken': 'Bu takma ad alınmış. Başka bir tane dene.',
      'thread-missing': 'Bu konu artık yok.',
      'rate-limited': 'Çok hızlı yazıyorsun. Birkaç dakika bekleyip tekrar dene.',
      forbidden: 'Hesabın bunu yapamaz.',
      'last-admin': 'Son yönetici sensin. Önce başka birini yönetici yap.',
      network: 'Forum sunucusu yanıt vermedi. Bağlantını kontrol edip tekrar dene.',
      failed: 'Bir şeyler ters gitti. Tekrar dene.'
    }
  },

  academy: {
    title: 'Akademi',
    lead: 'İşini bilenlerden kısa dersler. Birini seç, kendi hızında oku, sınavla kendini dene.',
    demoTitle: 'Demo modu.',
    demoBody: 'Dersler örnek, ilerlemen bu tarayıcıda kalır. Gerçek katalog sunucu (Supabase) bağlanınca açılır.',
    offlineTitle: 'Bağlantı kesik.',
    loadFailed: 'Akademi yanıt vermedi. Bağlantını kontrol edip tekrar dene.',
    empty: 'Henüz ders yok. Yakında tekrar bak.',
    levels: { beginner: 'Başlangıç', intermediate: 'Orta', advanced: 'İleri' },
    by: (name: string) => `Eğitmen: ${name}`,
    lessons: (n: number) => `${n} ders`,
    minutes: (n: number) => `${n} dk`,
    progress: (done: number, total: number) => `${done}/${total} ders`,
    progressLabel: 'Ders ilerlemesi',
    course: {
      lessonsTitle: 'Dersler',
      noLessons: 'Bu kursta henüz ders yok.',
      start: 'Başla',
      resume: 'Devam et',
      review: 'Baştan gözden geçir',
      done: 'Bitti',
      quizTag: 'Sınav',
      completedTitle: 'Kurs tamamlandı.',
      completedBody: 'Tüm dersleri bitirdin. İstediğini açıp tekrar okuyabilirsin.'
    },
    lesson: {
      position: (n: number, total: number) => `Ders ${n} / ${total}`,
      pagerLabel: 'Ders gezintisi',
      previous: 'Önceki ders',
      next: 'Sonraki ders',
      backToCourse: 'Kursa dön',
      finish: 'Dersi bitir',
      finished: 'Ders bitti.',
      imageMissing: 'Görsel yüklenemedi.',
      signInTitle: 'İlerlemeni kaydetmek için giriş yap',
      signInBody: 'Okumak herkese açık. Dersleri bitirilmiş işaretlemek ve kaldığın yeri korumak için giriş yap.',
      signInQuiz: (n: number) => `Bu dersin ${n} soruluk bir sınavı var. Çözmek ve ilerlemeni kaydetmek için giriş yap.`,
      quizTitle: 'Sınav',
      quizIntro: (n: number, pct: number) => `${n} soru. Dersi bitirmek için en az %${pct} doğru yapmalısın.`,
      alreadyPassed: 'Bu sınavı daha önce geçtin. İstersen tekrar çözebilirsin.',
      answerAll: 'Göndermeden önce tüm soruları cevapla.',
      submit: 'Cevapları gönder',
      right: 'Doğru',
      wrong: 'Yanlış',
      passed: 'Sınavı geçtin',
      failed: 'Henüz geçemedin',
      score: (score: number, total: number) => `${total} sorudan ${score} doğru.`,
      failedHint: 'Dersi bir daha oku ve yeniden dene.',
      tryAgain: 'Tekrar dene',
      retake: 'Yeniden çöz'
    },
    becomeInstructor: 'Eğitmen ol',
    check: {
      title: 'Kayıt kontrolü',
      crumb: 'Kayıt kontrolü',
      lead: 'Bir kayıt seç ve teslim dosyasının temellerine göre nasıl durduğuna bak: seviye, kırpılma, gürültü ve biçim.',
      cardBody: 'Kaydını kendi cihazında ölç: seviye, kırpılma, gürültü ve biçim. Dosya tarayıcından çıkmaz.',
      cardOpen: 'Kaydı kontrol et',
      lessonLink: 'Kaydını kontrol et',
      privacy:
        'Dosyan bu tarayıcıdan çıkmaz. Kendi cihazında ölçülür; dosya, sesi ve adı hiçbir yere yüklenmez ya da saklanmaz. Giriş yaptıysan yalnızca ölçüm sayıları ve bulgular, sonra E.V.A’ya sorabilmen için bu tarayıcıda tutulur.',
      scopeTitle: 'Bu araç neyi ölçmez',
      scope:
        'Yalnızca kayıt tekniğine bakar (seviye, kırpılma, gürültü, biçim). Oyunculuk, tonlama, telaffuz ya da tempo hakkında hiçbir şey söylemez. Temiz bir kayıt yine de zayıf bir okuma olabilir, tersi de geçerli.',
      pick: 'Bir ses dosyası seç',
      pickHint: (max: number) => `En iyisi WAV. Tarayıcının çalabildiği her biçim olur, en çok ${mb(max)}.`,
      busy: { reading: 'Dosya okunuyor…', decoding: 'Ses çözülüyor…', measuring: 'Ölçülüyor…' },
      errors: {
        size: (max: number) => `Dosya çok büyük (en çok ${mb(max)}).`,
        type: 'Bu bir ses dosyasına benzemiyor.',
        decode: 'Tarayıcın bu sesi okuyamadı. Bir WAV dosyası dene.',
        unsupported: 'Bu tarayıcı ses dosyalarını çözemiyor.',
        failed: 'Ölçerken bir şeyler ters gitti. Tekrar dene.'
      },
      resultTitle: 'Ölçümler',
      measures: {
        duration: 'Süre',
        channels: 'Kanal sayısı',
        sampleRate: 'Örnekleme hızı',
        format: 'Dosya biçimi',
        peak: 'Tepe seviyesi',
        rms: 'Ortalama seviye (RMS)',
        clipping: 'Kırpılmış örnekler',
        noise: 'Taban gürültüsü (tahmin)',
        silence: 'Sessize yakın kısım',
        dc: 'DC kayması'
      },
      seconds: (n: string) => `${n} sn`,
      unknown: 'bilinmiyor',
      notWav: 'WAV değil (sıkıştırılmış ya da bilinmiyor)',
      decodedRate: (hz: string) => `${hz} Hz (çözülmüş hâliyle)`,
      clippingValue: (pct: string, run: number) => `${pct} (en uzun dizi ${run})`,
      findingsTitle: 'Kuralların bulduğu',
      level: { ok: 'Tamam', warn: 'Uyarı', problem: 'Sorun' },
      findings: {
        ok: { title: 'Seviyeler iyi görünüyor', fix: 'Bu sayılarda düzeltilecek bir şey yok. Teslimden önce bir kez kulaklıkla dinle.' },
        empty: { title: 'Dosyada ses yok', fix: 'Başka bir dosya seç ya da yeniden kaydet.' },
        'too-short': { title: 'Çok kısa kayıt', fix: '1 saniyeden kısası güvenilir ölçülemez. Daha uzun bir kaydı kontrol et.' },
        clipping: {
          title: 'Kırpılma var',
          fix: 'Kazancı biraz düşür ve yeniden kaydet. Kırpılmış tepeler sonradan onarılamaz.'
        },
        'hot-peak': {
          title: 'Tepe çok yüksek',
          fix: 'Kazancı biraz düşür, en yüksek tepe -1 dBFS altında kalsın (kabaca -12 ile -6 arası rahattır).'
        },
        'too-quiet': {
          title: 'Seviye çok düşük',
          fix: 'Giriş kazancını biraz artır ya da mikrofona yaklaş, sonra yeniden kaydet. Sonradan yükseltmek gürültüyü de yükseltir.'
        },
        'noise-high': {
          title: 'Arka plan gürültüsü duyuluyor',
          fix: 'Fan gibi gürültü kaynaklarını kapat, mikrofona yaklaş ve yeniden kaydet.'
        },
        'noise-problem': {
          title: 'Arka plan gürültüsü yüksek',
          fix: 'Gürültü kaynağını (fan, bilgisayar, sokak) bul ve kapat, sonra yeniden kaydet. Yazılımla temizlemek sese zarar verir.'
        },
        'low-sample-rate': { title: 'Düşük örnekleme hızı', fix: 'Kaydediciyi 48 kHz yap ve yeniden kaydet.' },
        multichannel: {
          title: 'Birden fazla kanal var',
          fix: 'Tek mikrofonla konuşma için mono yeter. Tek kanal kaydet ya da dışa aktar.'
        },
        'bit-depth': { title: 'Bit derinliği 24 bitin altında', fix: 'Kaydedici izin veriyorsa 24 bit yap ve WAV olarak dışa aktar.' },
        'not-wav': {
          title: 'Dosya WAV değil',
          fix: 'Teslim için sıkıştırılmamış WAV kaydet ya da dışa aktar. Sıkıştırılmış dosyalar ayrıntı kaybeder.'
        },
        'dc-offset': {
          title: 'Dalga biçimi merkezden kaymış',
          fix: 'Kaydedicin sabit bir kayma ekliyor. Kabloyu ve arayüzü kontrol et ya da editöre söyle, sonradan giderilebilir.'
        },
        'mostly-silent': {
          title: 'Çoğu sessizlik',
          fix: 'Mikrofonun açık olduğundan emin ol, karşı taraf isterse uzun boşlukları kes.'
        }
      } as Record<FindingId, { title: string; fix: string }>,
      another: 'Başka bir dosyayı kontrol et',
      eva: {
        title: "E.V.A'ya sor",
        intro: "E.V.A bu sayıları okuyup en önemli iki düzeltmeyi söyleyebilir. Ona yalnızca sayılar ve notun gider. Dosya asla gitmez.",
        noteLabel: "E.V.A için not (isteğe bağlı)",
        noteHint: (max: number) => `Bu teslim hakkında ne söylemek istersin? En çok ${max} karakter.`,
        ask: "E.V.A'ya sor",
        asking: 'E.V.A cevaplıyor…',
        stop: 'Durdur',
        question: 'Bu kaydı teslim ölçütlerine göre değerlendir ve en önemli iki düzeltmeyi söyle.',
        noteIntro: 'Notum:',
        answerTitle: 'E.V.A diyor ki',
        answerNote: 'E.V.A yanılabilir. Yorumu tabloyla çelişirse tablodaki sayılar doğrudur.',
        unavailable: 'E.V.A şu an yanıt veremiyor. Yukarıdaki sonuçlar onsuz da eksiksiz.',
        piiTitle: 'Notunda kişisel bilgi var',
        piiWarn: (what: string) => `Notunda ${what} var gibi görünüyor. Gönderilmeden önce gizlenir ama istersen önce düzenleyebilirsin.`,
        piiBlocked: (what: string) => `Notunda ${what} var. Kaldır ve yeniden sor.`,
        edit: 'Notu düzenle',
        sendAnyway: 'Yine de sor'
      }
    },
    apply: {
      title: 'Eğitmen ol',
      lead: 'Bildiğini öğret. Alanını ve ne öğretmek istediğini yaz; her başvuruyu bir admin okur.',
      crumb: 'Başvuru',
      signIn: 'Başvurmak için giriş yap',
      checking: 'Hesabın kontrol ediliyor…',
      alreadyTitle: 'Zaten eğitmensin',
      alreadyBody: 'Hesabın burada zaten ders verebiliyor. Göndereceğin bir şey yok.',
      backToAcademy: 'Akademi’ye dön',
      field: 'Uzmanlık alanı',
      fieldHint: 'Kısa bir satır, örneğin “Altyazı” ya da “Oyun sesi”.',
      pitch: 'Ne öğretmek istiyorsun?',
      pitchHint: (min: number, max: number) => `${min} ile ${max} karakter arası: konular, kime göre, nasıl anlatacağın.`,
      count: (n: number, max: number) => `${n}/${max}`,
      link: 'Portföy bağlantısı (isteğe bağlı)',
      linkHint: 'İşlerini gösteren bir sayfa. https:// ile başlamalı.',
      privacy: 'Bunu bir admin okur. Kimlik numarası, banka ya da kart bilgisi yazma.',
      submit: 'Başvuruyu gönder',
      sending: 'Gönderiliyor…',
      sent: 'Başvurun gönderildi. Bir admin bakacak.',
      problems: {
        'field-short': (n: number) => `Alanı en az ${n} karakterle yaz.`,
        'field-long': (n: number) => `Alan ${n} karakteri geçmesin.`,
        'pitch-short': (n: number) => `Biraz daha anlat: en az ${n} karakter.`,
        'pitch-long': (n: number) => `${n} karakteri geçmesin.`,
        'link-invalid': 'Bağlantı https:// ile başlayan tam bir adres olmalı.'
      },
      pending: {
        title: 'Başvurun inceleniyor',
        body: (date: string) => `${date} tarihinde gönderdin. Bir admin karar verince sonucu burada göreceksin.`
      },
      approved: {
        title: 'Başvurun onaylandı',
        body: 'Eğitmen ekibine hoş geldin.',
        gone: 'Son başvurun onaylanmıştı ama hesabın yine sıradan üye. Yeniden başvurabilirsin.'
      },
      rejected: {
        title: 'Başvurun onaylanmadı',
        body: 'Bu sefer olmadı. Düzeltip yeniden başvurabilirsin.',
        note: 'Adminin notu'
      },
      yourApplication: 'Başvurun',
      loadFailed: 'Başvurun yüklenemedi. Bağlantını kontrol edip tekrar dene.'
    },
    errors: {
      'sign-in': 'İlerlemeni kaydetmek için önce giriş yap.',
      'not-found': 'Bu ders artık yok.',
      'quiz-required': 'Bu ders sınavı geçerek bitirilir.',
      invalid: 'Cevapların sınavla uyuşmadı. Dersi yenileyip tekrar dene.',
      'already-pending': 'Karar bekleyen bir başvurun zaten var.',
      'already-instructor': 'Hesabın zaten eğitmen.',
      'already-decided': 'Bu başvuruya başkası karar vermiş. Liste yenilendi.',
      'slug-taken': 'Bu adresi başka bir kurs kullanıyor. Farklı bir adres seç.',
      conflict: 'Biri aynı anda bunu değiştirdi. Yenileyip tekrar dene.',
      forbidden: 'Bunu yalnızca adminler yapabilir.',
      failed: 'Bir şeyler ters gitti. Tekrar dene.'
    }
  },

  notFound: {
    title: 'Sinyal yok',
    body: 'Aradığın sayfa burada değil. Bağlantı eskimiş ya da konu kaldırılmış olabilir.',
    home: 'Köprüye dön',
    linksTitle: 'Aradığın yer bunlardan biri olabilir',
    academy: 'Akademi',
    forum: 'Forum',
    privacy: 'Gizlilik'
  },

  errors: {
    title: 'Bir şeyler ters gitti',
    body: 'Bu sayfada bir sorun çıktı ve durdu. Yaptığın hiçbir şey sunucuda kaybolmadı. Sayfayı yenilemek çoğu zaman çözer.',
    reload: 'Sayfayı yenile',
    home: 'Ana sayfaya dön',
    staleTitle: 'Yeni sürüm var',
    staleBody: 'Sitenin bir parçası yüklenemedi. Büyük olasılıkla bu sayfa açıkken site güncellendi. Yeni sürümü almak için yenile.',
    staleReload: 'Yenile'
  },

  covers: {
    title: 'Kapak',
    hint: 'Kurs kartında ve kurs sayfasında, derste ise en üstte görünen resim. Hazır birini seç, kendi resmini yükle ya da bir adres yapıştır.',
    presets: 'Hazır kapaklar',
    none: 'Kapak yok',
    address: 'Kapak adresi',
    addressHint: 'https:// ile başlayan bir adres ya da media/academy/kapak.webp gibi bir site yolu.',
    preview: 'Önizleme',
    invalid: 'Kapak hazır bir kapak, https:// adresi ya da media/ yolu olmalı; boşluk ve tırnak içermemeli, en fazla 500 karakter olmalı.',
    unsaved: 'Geri kalanı kaydedildi ama kapak kaydedilmedi: veritabanında kapak SQL’inin (supabase/academy-covers.sql) önce çalıştırılması gerekiyor.',
    lessonFallback: 'Kapak yoksa ders, kursun kapağını gösterir.'
  },

  privacy: {
    title: 'Gizlilik',
    updated: 'Son güncelleme',
    updatedDate: '2026-12-01',
    lead: 'Bu sayfa sitenin neyi, nerede tuttuğunu ve kimin görebildiğini sade dille anlatır. Yalnızca bildiğimiz şeyleri yazdık. Bilmediğimiz yerde bilmediğimizi söylüyoruz.',
    sections: [
      {
        id: 'data',
        title: 'Neleri tutuyoruz',
        body: [
          'Siteyi giriş yapmadan gezebilirsin; o zaman bizde sana ait bir kayıt oluşmaz. Giriş yaptığında sunucuda (Supabase) şunlar tutulur:'
        ],
        items: [
          'Profil: giriş yönteminin verdiği ad, görünen ad, avatar adresi ve kimlik (Discord ile girdiysen Discord kimliği, kullanıcı adı, görünen ad ve avatar); ayrıca rolün, uzmanlık alanların ve seçtiysen profil arka planın. Profilleri herkes okuyabilir; Discord kimliğin bunun dışındadır, yalnızca sistemde durur ve başkalarına gösterilmez. Kullanıcı adını Mürettebat panelinden değiştirebilirsin.',
          'Forum: açtığın konular, yanıtların ve bildirimlerin. Konular ve yanıtlar gizlenmedikçe herkese açıktır; bildirimleri moderatörler görür.',
          'Akademi: bitirdiğin dersler ve sınav puanların (yalnızca sen görürsün); eğitmen başvurusu yaparsan alan, tanıtım, bağlantı, karar ve not (sen ve yöneticiler görür).',
          'Deneyim puanı: sana puan kazandıran olaylar (yalnızca sen görürsün).',
          'Kitaplık: oyunlar için "oynamak istiyorum", "oynadım", "ilgimi çekmedi" ve kurslar için "ilgileniyorum" işaretlerin. Önerileri kişiselleştirmek için kullanılır. Yalnızca sen görürsün ve hesabınla birlikte silinir.',
          'Denetim kaydı: moderatör ve yöneticilerin işlemleri (örneğin rol değişikliği) kaydedilir. Kaydı moderatörler ve yöneticiler okuyabilir.',
          'E.V.A olay kaydı: kişisel verileri maskelenmiş bir soru (en çok 300 karakter), kip, kaynak, geçen süre ve oyun. Kullanıcı kimliği ve IP adresi tutulmaz. Moderatörler ve yöneticiler okur, kayıtlar 90 gün sonra silinir.'
        ]
      },
      {
        id: 'email',
        title: 'E-posta ile giriş',
        body: [
          'E-posta adresiyle giriş yaparsan adresin yalnızca kimlik sağlayıcıda (Supabase Auth) tutulur. Profiline kopyalanmaz; bu yüzden forumda ya da sitenin başka bir yerinde görünmez.'
        ]
      },
      {
        id: 'voice',
        title: 'Ses dosyan',
        body: [
          'Kayıt kontrolünde seçtiğin ses dosyası tarayıcından çıkmaz. Dosya kendi cihazında çözülür ve ölçülür; dosya, örnekleri ve adı hiçbir yere gönderilmez ya da kaydedilmez.',
          'Yalnızca "E.V.A\'ya sor" düğmesine basarsan bazı şeyler dışarı çıkar: ölçülen sayılar, bulguların başlıkları ve yazdıysan isteğe bağlı notun (en çok 500 karakter; e-posta, telefon, kimlik, IBAN ve kart numaraları maskelenir).'
        ]
      },
      {
        id: 'eva',
        title: 'E.V.A ve dil modeli',
        body: [
          'E.V.A çoğu soruya sitenin kendi bilgisiyle tarayıcında yanıt verir. Yapay zekâ yanıtları açıkken (ekip açtıysa ve sohbette sen kapatmadıysan) mesajın dil modeli sağlayıcısına (Groq) gider: sohbetin son altı turu ve yeni sorun. E-posta, telefon, kimlik, IBAN ve kart numaraları önce maskelenir, her tur 2000 karakterle kesilir. Bu maskeleme bir desen denetimidir: ad, adres ya da bir hikâyeyi tanımaz. Bunları sohbete yazma.',
          'Bununla birlikte bilgi kayıtlarından birkaçı, ekip adı, iletişim e-postası, hizmet adları ve dilin gider. Sitenin kodu sohbet metnini saklamaz. Sağlayıcının kendi tarafında ne yaptığını bilmiyoruz.',
          '"E.V.A profilimi kullanabilir" izni (hasar:eva-profile olarak saklanır) varsayılan olarak kapalıdır. Kapalıyken profil özetin yalnızca tarayıcında, yerel yanıtlar ve öneriler için kullanılır. Açarsan, yanıtları kişiselleştirmek için kısa ve sınırlı bir profil özeti de dil modeline gider. İstediğin zaman yeniden kapatabilirsin.',
          'E.V.A\'nın isteğe bağlı tarayıcı içi modelini açarsan kütüphanesi jsDelivr\'den, model dosyaları Hugging Face\'ten indirilir. O modele yazdıkların sayfadan çıkmaz.'
        ]
      },
      {
        id: 'browser',
        title: 'Tarayıcında neler kalır',
        body: [
          'Bunlar kendi cihazında, tarayıcının depolamasında saklanır (adları hasar: ile başlar). Tarayıcında sitenin verilerini temizleyerek silebilirsin. "Bu sekme" olanlar sekme kapanınca silinir.'
        ],
        rows: [
          ['hasar:locale', 'Seçtiğin dil.'],
          ['hasar:sound, hasar:volume, hasar:motion', 'Ses, ses düzeyi ve animasyon ayarların.'],
          ['hasar:trivia-best', 'Trivia rekorun.'],
          ['hasar:eva:voice, hasar:eva:ai', 'E.V.A ayarların: ses ve yapay zekâ yanıtları.'],
          ['hasar:last-check', 'Son kayıt kontrolü: yalnızca ölçümler ve kural bulguları; dosya ya da ses asla.'],
          ['hasar:wizard-prefs', 'Oyun sihirbazındaki son seçimlerin.'],
          ['hasar:eva-profile', 'E.V.A\'nın profilini kullanma iznin (varsayılan kapalı).'],
          ['hasar:library', 'Giriş yapmamışken kitaplık işaretlerin. Giriş yapınca hesabına taşınır.'],
          ['Seri sayacı', 'Yalnızca demo kipinde (site sunucusuz çalışırken): günlük seri tarayıcıda hesaplanır.'],
          ['Giriş oturumu', 'Supabase kütüphanesi oturumunu açık tutmak için tarayıcı depolamasını kullanır (sb- ile başlayan anahtarlar).'],
          ['Demo kipi', 'Site sunucusuz çalışırken forum yazıları, ilerleme ve puanlar bunun yerine bu tarayıcıda tutulur (hasar:forum, hasar:academy-progress, hasar:xp gibi anahtarlar).'],
          ['Yönetici ayarları', 'Yalnızca yöneticiler için: yönetim panelinde yazılan bağlantı anahtarları (hasar:admin-connections) o yöneticinin tarayıcısında kalır.'],
          ['Bu sekme: hasar:eva:log', 'Bu sekmedeki E.V.A sohbeti.'],
          ['Bu sekme: hasar:booted, hasar:auth-return', 'Açılış animasyonunun gösterilip gösterilmediği ve girişten sonra dönülecek sayfa.'],
          ['Bu sekme: hasar:eva:offered, hasar:xp-daily, hasar:xp-profile', 'E.V.A’nın profil izni önerisini bu sekmede gösterip göstermediği ve günlük ziyaret ile profil puanının bu sekmede zaten istendiği.'],
          ['hasar:auth-return-email', 'E-posta ile girişte, bağlantı yeni sekmede açılırsa dönülecek sayfa. Bir saat sonra geçersiz olur.']
        ]
      },
      {
        id: 'cookies',
        title: 'Çerezler',
        body: [
          'Site kendi izleme ya da analiz çerezini kullanmaz; kodunda analiz ya da reklam betiği yoktur. Oturumunu açık tutmak için Supabase kütüphanesi tarayıcı depolamasını kullanır (yukarıya bak). Sitenin başka şirketlerden yüklediği dosyaları (sonraki bölüm) o şirketler yönetir; onların çerez uygulamalarını biz denetlemiyoruz ve bilmiyoruz.'
        ]
      },
      {
        id: 'third',
        title: 'Dahil olan diğer şirketler',
        body: ['Site kullanılırken şu taraflara veri ulaşır:'],
        items: [
          'Discord ve Google: yalnızca giriş için onları kullanırsan. Site, dönüş adresinden başka kendi verisini göndermez.',
          'Supabase: veritabanı, giriş, dosya depolama ve E.V.A işlevi. "Neleri tutuyoruz" bölümündeki her şey burada durur.',
          'Barındırma sağlayıcısı: site dosyalarını sunar, bu yüzden sıradan web isteklerini görür.',
          'Groq: E.V.A\'nın yapay zekâ yanıtlarının arkasındaki dil modeli (yukarıya bak).',
          'Google Fonts: sitenin yazı tipleri bir sayfa açılırken Google\'dan yüklenir.',
          'Oyun kapakları ve profil resimleri sağlayıcılarının sunucularından yüklenir (örneğin oyun kapakları için Steam).',
          'Başka bir şirketten yüklenen her dosya için tarayıcın o şirketin sunucusuna sorar; IP adresin ve tarayıcı bilgin ona ulaşır.'
        ],
        body2: ['Bu şirketlerin verileri hangi ülkede işlediğini ve her biriyle aramızdaki tam şartları bilmiyoruz; bu yüzden burada yazmıyoruz.'],
        mail: 'Ayrıntılar için bize yazın'
      },
      {
        id: 'rights',
        title: 'Senin seçeneklerin',
        body: [
          'Hesabını kendin silebilirsin: Mürettebat panelini aç, Hesap bölümüne git ve "Hesabımı sil"e bas. Profilin, ilerlemen, puanların, eğitmen başvuruların, bildirimlerin ve kitaplık işaretlerin silinir. Sahibi olduğun kurslar dersleriyle birlikte silinir. Forumdaki konuların ve yanıtların "eski üye" imzasıyla kalır. Denetim kaydı satırları sana bağlantısız kalır, ama kaydın içine yazılmış bir kullanıcı adı durabilir.',
          'Verilerini görmek, düzeltmek ya da dışa aktarmak için henüz otomatik bir yol yok. Bunlar ve diğer tüm talepler için bize yaz.'
        ],
        mail: 'Bize yazın'
      },
      {
        id: 'retention',
        title: 'Ne kadar süre tutulur',
        body: [
          'Yalnızca bildiklerimizi yazıyoruz. E.V.A olay kaydı 90 gün sonra silinir. Tarayıcıdaki kayıtlar sen temizleyene kadar durur (sekme kayıtları sekme kapanana kadar). Diğer kayıtlar için ayrı bir süre belirlenmedi; önceki bölümde kalacağı yazılanlar dışında hesap silinene kadar durur.'
        ]
      }
    ] as Array<{ id: string; title: string; body: string[]; items?: string[]; rows?: string[][]; body2?: string[]; mail?: string }>,
    contactLead: 'Bu sayfa ya da verilerin hakkında sorular için yaz'
  },

  footer: {
    contact: 'İletişim',
    games: 'Oyun verileri: RAWG',
    ui: 'Arayüz: Arwes',
    admin: 'İstasyon yönetimi'
  },

  admin: {
    title: 'İstasyon yönetimi',
    lead: 'Sitenin içeriğini düzenle, foruma göz kulak ol.',
    modes: {
      live: 'Canlı: kaydettiğin anda değişiklik herkes için sitede.',
      local: 'Yerel dosyalar: kaydetmek bu bilgisayardaki public/content/ dosyalarına yazar. Yayına almak için bu dosyaları commit’le.',
      static: 'Salt okunur: sitenin bu kopyasının sunucusu yok. npm run dev ile düzenle ya da Supabase bağla.'
    },
    signedInAs: (name: string, role: string) => `${name} olarak giriş yapıldı (${role}).`,
    databaseOffline:
      'Supabase yanıt vermedi; site depodaki içerik dosyalarını gösteriyor. Sunucu dönene kadar kaydetme başarısız olur.',
    gate: {
      title: 'Sadece mürettebat',
      signIn: 'Discord ile giriş yap. Yönetim paneli yönetici ya da moderatör rolü olan hesaplara açılır.',
      noRole: (username: string) => `@${username} olarak giriş yaptın ama bu hesabın yönetici ya da moderatör rolü yok.`,
      firstAdmin: 'Bir yönetici sana Üyeler bölümünden rol verebilir. İlk yönetici için bunu Supabase’de (SQL Editor) bir kez çalıştır:'
    },
    tabs: {
      games: 'Oyunlar',
      trivia: 'Trivia',
      crew: 'Ekip',
      services: 'Hizmetler',
      site: 'Site',
      reports: 'Bildirimler',
      members: 'Üyeler',
      log: 'Kayıt',
      setup: 'Kurulum',
      works: 'İşlerimiz',
      voices: 'Replikler',
      eva: 'E.V.A',
      applications: 'Başvurular',
      academy: 'Akademi'
    },
    sections: 'Yönetim bölümleri',
    search: 'Ara',
    add: {
      games: 'Oyun ekle',
      trivia: 'Soru ekle',
      crew: 'Ekip üyesi ekle',
      services: 'Hizmet ekle',
      works: 'İş ekle',
      voices: 'Replik ekle',
      faq: 'Soru ekle'
    },
    newItem: 'Yeni kayıt',
    save: 'Kaydet',
    saving: 'Kaydediliyor…',
    savedLive: 'Kaydedildi. Şu an sitede.',
    savedLocal: (file: string) => `${file} dosyasına kaydedildi.`,
    saveErrors: {
      forbidden: 'Sunucu kaydı reddetti. Hesabının yönetici rolü olmalı.',
      network: 'Sunucu yanıt vermedi. Hiçbir şey kaydedilmedi; tekrar dene.',
      'read-only': 'Sitenin bu kopyası salt okunur. npm run dev ile düzenle ya da Supabase bağla.',
      failed: 'Kaydetme başarısız oldu. Tekrar dene.'
    },
    cancel: 'Vazgeç',
    close: 'Düzenleyiciyi kapat',
    delete: 'Sil',
    deleteConfirm: 'Bu kayıt siteden silinsin mi?',
    deleteYes: 'Evet, sil',
    deleted: 'Silindi.',
    moveUp: 'Yukarı taşı',
    moveDown: 'Aşağı taşı',
    empty: 'Burada henüz bir şey yok.',
    noResults: 'Eşleşme yok.',
    required: (field: string) => `${field} zorunlu.`,
    duplicate: (name: string) => `${name} zaten listede.`,
    english: 'İngilizce',
    turkish: 'Türkçe',
    copy: 'Kopyala',
    copied: 'Kopyalandı.',
    voicesIntro:
      'Biri ana sayfadaki ses dalgasının üzerinde bir süre durunca (ya da “Ekipten bir ses dinle”ye dokununca) çalar. Her seferinde rastgele biri seçilir.',
    eva: {
      intro:
        'E.V.A sağ alt köşedeki asistan. Önce aşağıdaki sorulardan, sonra sitedeki hizmetlerden, ekipten, işlerden ve oyunlardan cevap verir.',
      settings: 'Asistan',
      name: 'Ad',
      greeting: 'İlk mesaj',
      fallback: 'Cevabı olmadığında',
      fallbackHint: 'Yanında ekibe e-posta gönderme düğmesi çıkar (Site → iletişim e-postası).',
      voice: 'Ses',
      voiceEnabled: 'Cevapları sesli oku',
      voiceEnabledHint: 'Ziyaretçi sohbetteki hoparlör düğmesiyle sesini kapatabilir. Arayüz sesleri kapalıyken de çalışır.',
      voiceFor: (lang: string) => `Ses (${lang})`,
      voiceDefault: 'Dilin ilk sesi',
      voiceHint: 'Sesler ziyaretçinin tarayıcısından ve sisteminden gelir, cihazdan cihaza değişir. Seçilen ses yoksa o dilin ilk sesi kullanılır.',
      pitch: 'Ton',
      rate: 'Hız',
      test: 'Dene',
      testLine: {
        en: 'Hello, I am E.V.A. How can I help you today?',
        tr: 'Merhaba, ben E.V.A. Bugün sana nasıl yardımcı olabilirim?'
      } as Record<string, string>,
      remote: 'Yapay zekâ cevapları (Groq)',
      remoteEnabled: 'Cevapları büyük bir dil modeliyle yaz',
      remoteEnabledHint:
        'E.V.A her cevabı yapay zekâyla (Groq üzerinde gpt-oss-120b) yazar; bulduğu soru ve site bilgilerinden yararlanır. Soru ve bu bilgiler ABD’li bir şirket olan Groq’a gönderilir; e-posta adresi, telefon gibi kişisel veriler önce silinir. README’deki sunucu tarafı gerekir (denerken .env’de bir anahtar). Başarısız olursa E.V.A hızlı cevap verir. Kapalıyken hiçbir şey ziyaretçinin tarayıcısından çıkmaz.',
      model: 'Dil modeli',
      modelEnabled: 'Yapay zekâ modelini ziyaretçilere sun',
      modelEnabledHint:
        'Yalnızca yapay zekâ cevapları kapalıyken ya da kullanılamıyorken sunulur. Ziyaretçi “Yapay zekâ modeli”ni seçince bir kez indirir (0,5 ile 0,8 GB arası). Tarayıcısında çalışır, cevabı ziyaretçinin kendi cihazı yazar ve hiçbir şey gönderilmez.',
      semantic: 'Akıllı arama',
      semanticEnabled: 'Soruları anlamına göre de eşleştir',
      semanticEnabledHint:
        'Sohbet açılınca ziyaretçinin tarayıcısında küçük bir model (yaklaşık 120 MB, bir kez) yüklenir; böylece “kargom kayboldu” gibi bir soru teslimat cevabını bulabilir. Hazır olana kadar ve yüklenemezse E.V.A yalnızca kelimelerle eşleştirir.',
      semanticId: 'Arama modeli',
      semanticIdHint: 'Hugging Face’te ONNX ağırlıkları olan çok dilli bir e5 gömme modeli. Varsayılan: Xenova/multilingual-e5-small. Başka modeller farklı metin önekleri isteyebilir.',
      modelId: 'Model',
      modelIdHint: 'Hugging Face’te ONNX ağırlıkları olan bir sohbet modeli (onnx-community). Varsayılan: onnx-community/Qwen2.5-0.5B-Instruct.',
      faq: 'Sorular ve cevaplar',
      faqIntro: 'Cevapları E.V.A’nın söylemesini istediğin gibi yaz. Anahtar kelimeler sorunun başka soruluş biçimleri; iki dilde de aranır.',
      question: 'Soru',
      keywords: 'Anahtar kelimeler',
      keywordsHint: 'Virgülle ayır, ör. fiyat, ücret, ne kadar',
      answer: 'Cevap',
      link: 'Düğme bağlantısı',
      linkHint: 'İsteğe bağlı: /forum ya da /wizard gibi bir sayfa veya bir adres.',
      stats: {
        title: 'İstatistikler',
        intro: 'Ziyaretçilerin E.V.A’ya sorduğu şeyler. Sorular anonim olarak (kişisel veriler silinir) en fazla 90 gün saklanır.',
        period: 'Dönem',
        last: (days: number) => `Son ${days} gün`,
        loading: 'İstatistikler yükleniyor…',
        failed: 'İstatistikler yüklenemedi. Yalnızca yöneticiler ve moderatörler okuyabilir.',
        retry: 'Tekrar dene',
        localOnly: 'Supabase bağlı değil; yalnızca bu tarayıcıda sorulan sorular sayılır.',
        off: 'Bu sürümde veritabanı yok, hiçbir şey kaydedilmiyor.',
        truncated: 'Yüklenebilenden fazla olay var; rakamlar en az bu kadar demektir.',
        empty: 'Bu dönemde henüz soru yok.',
        total: 'Soru',
        deflection: 'İnsansız cevaplanan',
        deflectionHint: '“Ekibe yaz” önerilmeyenler',
        fallback: 'Anlaşılamayan',
        fallbackHint: 'Cevabı olmadığında verilen mesajla karşılananlar',
        smart: 'Akıllı arama kullanıldı',
        up: '👍 Faydalı',
        down: '👎 Faydasız',
        ratio: '👍 oranı',
        median: 'Ortanca cevap süresi',
        handoffClicks: '“Ekibe yaz” tıklaması',
        unanswered: 'En çok sorulan cevapsız sorular',
        unansweredEmpty: 'Her sorunun bir cevabı vardı.',
        times: (n: number) => `${n}×`,
        addFaq: 'SSS olarak ekle',
        disliked: 'En çok 👎 alan cevaplar',
        dislikedEmpty: 'Bu dönemde kimse 👎 vermedi.',
        noEntry: 'Eşleşen kayıt yok',
        dislikedMeta: (down: number, up: number, asked: number) => `👎 ${down} · 👍 ${up} · ${asked} kez soruldu`
      }
    },
    media: {
      upload: { audio: 'Ses yükle', image: 'Görsel yükle' },
      uploading: 'Yükleniyor…',
      remove: 'Kaldır',
      errors: {
        type: () => 'Bu dosya türü kabul edilmiyor. Ses: mp3, ogg, webm, wav, m4a. Görsel: jpg, png, webp, gif.',
        size: (max: number) => `Dosya çok büyük (en fazla ${mb(max)}).`,
        forbidden: () => 'Sunucu yüklemeyi reddetti. Hesabının yönetici rolü olmalı.',
        network: () => 'Sunucu yanıt vermedi. Tekrar dene.',
        'read-only': () => 'Yükleme için npm run dev ya da Supabase gerekir. Bunun yerine adres yapıştır.',
        failed: () => 'Yükleme başarısız oldu. Tekrar dene.'
      }
    },
    bulk: {
      open: 'Toplu ekle',
      title: 'Toplu oyun ekle',
      label: 'Her satıra bir oyun',
      placeholder: 'Hades\nDisco Elysium | Rol yapma oyunlarındaki en iyi yazım\nhttps://store.steampowered.com/app/1145360/Hades/',
      hint: 'Oyun adı ya da Steam mağaza bağlantısı. Adın sonuna “| not” eklersen öneri metni o olur. Tablodan yapıştırılan satırlar da olur (ilk sütun).',
      search: 'Oyunları bul',
      searching: 'RAWG’de aranıyor…',
      summary: (found: number, dupes: number, missing: number) =>
        [`${found} bulundu`, dupes ? `${dupes} zaten listede` : '', missing ? `${missing} bulunamadı` : ''].filter(Boolean).join(', ') + '.',
      status: {
        waiting: 'Sırada',
        searching: 'Aranıyor',
        found: 'Yeni',
        duplicate: 'Zaten listede',
        missing: 'Bulunamadı',
        failed: 'Hata'
      },
      include: (name: string) => `${name} eklensin`,
      other: (name: string) => `${name} için diğer sonuçlar`,
      add: (n: number) => `${n} oyun ekle`,
      added: (n: number) => `${n} oyun eklendi.`,
      after:
        'Ruh hali, oyuncu sayısı, oturum süresi ve zorluk RAWG’in tür ve etiketlerinden tahmin edilir; öneri metni RAWG açıklamasıyla başlar. Vaktin olunca her oyunda bir göz at.'
    },
    fields: {
      name: 'Ad',
      year: 'Yıl',
      genres: 'Türler',
      genresHint: 'Virgülle ayır.',
      platforms: 'Platformlar',
      moods: 'Ruh halleri',
      difficulty: 'Zorluk',
      session: 'Oturum süresi',
      players: 'Oyuncu',
      turkish: 'Türkçe desteği',
      why: 'Neden öneriyoruz',
      image: 'Kapak görseli adresi',
      imageHint: 'Boş bırakırsan Steam kapağı kullanılır.',
      steamAppId: 'Steam App ID',
      steamHint: 'Oyunun Steam mağaza adresindeki sayı.',
      rawgSlug: 'RAWG kısa adı',
      metacritic: 'Metacritic',
      category: 'Kategori',
      question: 'Soru',
      correct: 'Doğru cevap',
      wrong: (n: number) => `Yanlış cevap ${n}`,
      explanation: 'Açıklama',
      role: 'Görev',
      voice: 'Ses rengi',
      fieldsOfWork: 'Alanlar',
      demo: 'Demo kaydı',
      demoHint: 'public/sounds/ içinde bir dosya, ör. sounds/demo.mp3',
      description: 'Açıklama',
      crewName: 'Dublaj ekibinin adı',
      holdSeconds: 'Replik gecikmesi (saniye)',
      holdSecondsHint: 'Ana sayfadaki ses dalgasının üzerinde ne kadar durulunca replik penceresi açılsın. 1 ile 10 arası.',
      title: 'Başlık',
      credit: 'Ne yaptık',
      creditHint: 'ör. Türkçe dublaj, dört ses',
      cover: 'Kapak görseli',
      coverHint: 'Görsel yükle ya da adres yapıştır. Yatay görseller en iyi durur.',
      link: 'Bağlantı',
      linkHint: 'YouTube, Steam, itch.io… (isteğe bağlı)',
      linkInvalid: 'Bağlantı https:// ile başlamalı.',
      featured: 'Öne çıkan: başta, yıldızla göster',
      speaker: 'Konuşan',
      speakerHint: 'Genelde ekipten birinin adı.',
      voiceRole: 'Karakter ya da tarz',
      voiceRoleHint: 'ör. Kötü karakter, Anlatıcı (isteğe bağlı)',
      line: 'Replik',
      recording: 'Kayıt',
      recordingHint: 'Ses dosyası yükle ya da adres yapıştır. Kayıt yoksa repliği istasyon sesi okur.',
      contactEmail: 'İletişim e-postası',
      introAudio: 'Tanıtım sesi',
      introAudioHint: 'public/sounds/ içinde bir dosya. Boş bırakırsan hareketli sinyal görünür.'
    },
    players: { solo: 'Sadece tek kişilik', group: 'Sadece çok oyunculu', both: 'Tek ya da çok oyunculu' },
    turkishSupport: {
      unset: 'Belirtilmedi',
      dub: 'Türkçe dublaj',
      subtitles: 'Türkçe altyazı',
      none: 'Türkçe yok'
    },
    rawg: {
      title: 'RAWG’den doldur',
      placeholder: 'Oyun adı',
      search: 'RAWG’de ara',
      use: 'Kullan',
      needKey: 'Arama için Kurulum bölümüne bir RAWG anahtarı ekle.',
      failed: 'RAWG yanıt vermedi. Kurulum bölümündeki anahtarı kontrol et.',
      none: 'RAWG bu adla bir şey bulamadı.',
      filled: 'RAWG’den dolduruldu. Alanları kontrol edip kaydet.'
    },
    steamCover: 'Steam kapağını kullan',
    steamFill: {
      button: 'Steam kapaklarını doldur',
      working: (done: number, total: number) => `Steam denetleniyor ${done}/${total}…`,
      summary: (filled: number, notOnSteam: number, failed: number, skipped: number) =>
        [
          `${filled} dolduruldu`,
          `${notOnSteam} Steam'de yok`,
          `${failed} başarısız`,
          skipped ? `${skipped} atlandı (RAWG kısa adı yok)` : ''
        ]
          .filter(Boolean)
          .join(', ') + '.',
      saved: (n: number) => (n === 1 ? '1 oyuna Steam kapağı eklendi.' : `${n} oyuna Steam kapağı eklendi.`)
    },
    coverMissing: 'Bu adreslerden henüz bir kapak yüklenmiyor.',
    reports: {
      lead: 'Üyelerin bildirdiği gönderiler. Gizlenen gönderi forumdan kalkar; moderatörler görmeye ve geri açmaya devam eder.',
      empty: 'Açık bildirim yok.',
      count: (n: number) => `${n} bildirim`,
      hide: 'Gönderiyi gizle',
      keep: 'Gönderi kalsın, bildirimleri kapat',
      close: 'Bildirimleri kapat',
      hidden: 'Gönderi gizlendi, bildirimler kapandı.',
      dismissed: 'Bildirimler kapandı.'
    },
    applications: {
      lead: 'Akademi’de ders vermek isteyen üyeler. Onay, üyeyi eğitmen yapar; moderatör ve adminler rolünü korur.',
      empty: 'Bekleyen başvuru yok.',
      pendingTitle: 'Bekleyenler',
      historyTitle: 'Son kararlar',
      historyEmpty: 'Henüz karar yok.',
      field: 'Alan',
      link: 'Portföy',
      sent: (when: string) => `Gönderildi: ${when}`,
      decided: (when: string) => `Karar: ${when}`,
      approve: 'Onayla',
      reject: 'Reddet',
      confirmReject: 'Başvuruyu reddet',
      cancel: 'Vazgeç',
      noteLabel: (name: string) => `${name} için red nedeni (isteğe bağlı)`,
      noteHint: 'Başvuran bu notu görür.',
      approved: 'Başvuru onaylandı.',
      rejected: 'Başvuru reddedildi.',
      status: { pending: 'Bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi' }
    },
    academy: {
      lead: 'Kurslar, dersler ve sınav soruları. Adminler her kursu, eğitmenler kendi kurslarını düzenler. Kaydettiğin anda ziyaretçiler görür.',
      demoNote: 'Demo modu: düzenlemeler bu tarayıcıda kalır. Düzenlemek için admin ya da eğitmen olarak giriş yap.',
      noAccess: 'Kursları yalnızca adminler ve eğitmenler düzenleyebilir. Bu hesaplardan biriyle giriş yap.',
      coursesTitle: 'Kurslar',
      newCourse: 'Yeni kurs',
      empty: 'Henüz kurs yok. “Yeni kurs” ile başla.',
      status: { published: 'Yayında', draft: 'Taslak' },
      by: (name: string) => `${name}`,
      lessonCount: (n: number) => `${n} ders`,
      minutes: (n: number) => `${n} dk`,
      course: {
        newTitle: 'Yeni kurs',
        slug: 'Adres',
        slugHint: 'Küçük harf, rakam ve tire. Bağlantı olur: #/academy/course/<adres>.',
        title: 'Başlık',
        summary: 'Özet',
        level: 'Seviye',
        position: 'Sıra',
        positionHint: 'Küçük sayılar katalogda önce gelir.',
        save: 'Kursu kaydet',
        publish: 'Yayınla',
        unpublish: 'Yayından kaldır',
        publishHint: 'Taslakları yalnızca sen ve adminler görür. Yayınlamak yaptığın düzenlemeleri de kaydeder.',
        deleteConfirm: 'Bu kurs tüm dersleri, sınavları ve ilerlemeleriyle silinsin mi?',
        saved: 'Kurs kaydedildi.',
        published: 'Kurs yayında.',
        unpublished: 'Kurs yeniden taslak.',
        deleted: 'Kurs silindi.'
      },
      lessons: {
        title: 'Dersler',
        add: 'Yeni ders',
        empty: 'Henüz ders yok.',
        saveFirst: 'Önce kursu kaydet, sonra ders ekle.',
        quiz: 'Sınav',
        reordered: 'Sıra kaydedildi.'
      },
      lesson: {
        newTitle: 'Yeni ders',
        back: 'Kursa dön',
        title: 'Başlık',
        minutes: 'Dakika',
        minutesHint: 'Okuma ve uygulama süresi, 1 ile 600 arası.',
        body: 'Ders metni',
        editingLanguage: 'Metin dili',
        bodyHint: 'Boş satır yeni paragraf başlatır. “- ” ile başlayan satır liste maddesidir. Tek başına duran ![açıklama](adres) satırı resimdir.',
        addImage: 'Resim ekle',
        uploading: 'Yükleniyor…',
        imageAdded: 'Resim imlecin olduğu yere eklendi. Kalıcı olması için dersi kaydet.',
        imageHint: 'Resimler sitede saklanır. Yükleme olmazsa resim adresini kendin ayrı bir satıra yapıştır: ![açıklama](https://…).',
        preview: 'Önizleme',
        previewEmpty: 'Önizlenecek bir şey yok.',
        save: 'Dersi kaydet',
        saved: 'Ders kaydedildi.',
        deleteConfirm: 'Bu ders ve sınavı silinsin mi?',
        deleted: 'Ders silindi.',
        loading: 'Ders yükleniyor…'
      },
      quiz: {
        title: 'Sınav',
        intro: (percent: number) =>
          `Soru yoksa sınav da yok: öğrenciler dersi okudum diye işaretleyerek bitirir. Soru varsa geçmek için %${percent} doğru gerekir. Cevaplar öğrencilere hiç gönderilmez.`,
        add: 'Soru ekle',
        question: (n: number) => `Soru ${n}`,
        prompt: 'Soru metni',
        option: (n: number) => `Seçenek ${n}`,
        correct: 'Doğru cevap',
        correctFor: (q: number, n: number) => `Soru ${q}: doğru cevap ${n}. seçenek`,
        optionField: (q: number, n: number, lang: string) => `Soru ${q}, ${n}. seçenek (${lang})`,
        addOption: 'Seçenek ekle',
        removeOption: (q: number, n: number) => `Soru ${q}, ${n}. seçeneği kaldır`,
        remove: (q: number) => `${q}. soruyu kaldır`,
        moveUp: (q: number) => `${q}. soruyu yukarı taşı`,
        moveDown: (q: number) => `${q}. soruyu aşağı taşı`
      },
      discard: {
        question: 'Kaydedilmemiş değişikliklerin var. Kaydetmeden çıkılsın mı?',
        yes: 'Değişiklikleri at',
        no: 'Düzenlemeye devam'
      },
      problems: {
        slug: (min: number, max: number) =>
          `Adres ${min} ile ${max} karakter olmalı: küçük harf, rakam ve tekil tireler (home-studio-voice gibi).`,
        title: (lang: string, min: number, max: number) => `${lang} başlık ${min} ile ${max} karakter olmalı.`,
        summary: (lang: string, max: number) => `${lang} özet en çok ${max} karakter olabilir.`,
        level: 'Bir seviye seç.',
        position: (max: number) => `Sıra, 0 ile ${max} arasında bir tam sayı olmalı.`,
        body: (lang: string, max: number) => `${lang} ders metni en çok ${max} karakter olabilir.`,
        minutes: (min: number, max: number) => `Dakika, ${min} ile ${max} arasında bir tam sayı olmalı.`,
        questions: (max: number) => `Bir derste en çok ${max} soru olabilir.`,
        prompt: (n: number, lang: string, min: number, max: number) => `Soru ${n}: ${lang} metin ${min} ile ${max} karakter olmalı.`,
        optionsCount: (n: number, min: number, max: number) => `Soru ${n} için ${min} ile ${max} arası seçenek gerekir.`,
        optionEmpty: (n: number) => `Soru ${n}: her seçeneği iki dilde de doldur.`,
        optionLong: (n: number, max: number) => `Soru ${n}: bir seçenek en çok ${max} karakter olabilir.`,
        correct: (n: number) => `Soru ${n}: doğru seçeneği işaretle.`
      }
    },
    members: {
      lead: 'Giriş yapmış herkes. Kimin moderasyon yapacağına ve kimin siteyi düzenleyeceğine roller karar verir.',
      search: 'Ad ya da kullanıcı adı',
      role: (name: string) => `${name} için rol`,
      roles: { member: 'Üye', instructor: 'Eğitmen', moderator: 'Moderatör', admin: 'Yönetici' },
      you: 'sen',
      selfHint: 'Kendi rolünü değiştirmek için başka bir yöneticiye sor.',
      changed: 'Rol değişti.',
      rolesHelp:
        'Moderatörler gönderi ve konu gizler, konu sabitler, bildirimlere bakar. Yöneticiler bunlara ek olarak siteyi düzenler ve rol verir. Eğitmenler rozet alır (dersler sonra gelecek).'
    },
    log: {
      lead: 'Yöneticilerin ve moderatörlerin yaptığı her işlem, en yenisi üstte. Bu liste kimse tarafından düzenlenemez ya da silinemez.',
      empty: 'Henüz kayıt yok.',
      system: 'Sistem',
      contentSave: (file: string, a: number, c: number, r: number) => {
        const parts = [a ? `${a} eklendi` : '', c ? `${c} değişti` : '', r ? `${r} silindi` : ''].filter(Boolean)
        return `${file}: ${parts.length ? parts.join(', ') : 'kaydedildi'}`
      },
      contentFirst: (file: string, n: number | null) =>
        `${file}: sunucuya ilk kayıt${n === null ? '' : ` (${n} kayıt)`}`,
      role: (who: string, from: string, to: string) => `${who}: ${from} → ${to}`,
      reportsClose: (thread: string, n: number, hidden: boolean) =>
        `“${thread}” konusunda ${n} bildirim kapandı${hidden ? ', gönderi gizlendi' : ''}`,
      actions: {
        'thread.pin': (x: string) => `“${x}” sabitlendi`,
        'thread.unpin': (x: string) => `“${x}” sabitlemesi kaldırıldı`,
        'thread.hide': (x: string) => `“${x}” konusu gizlendi`,
        'thread.unhide': (x: string) => `“${x}” konusu tekrar açıldı`,
        'thread.delete': (x: string) => `“${x}” konusu silindi`,
        'post.hide': (x: string) => `“${x}” içinde bir gönderi gizlendi`,
        'post.unhide': (x: string) => `“${x}” içinde bir gönderi tekrar açıldı`,
        'post.delete': (x: string) => `“${x}” içinde bir gönderi silindi`,
        'application.approve': (x: string) => `${x} eğitmen olarak onaylandı`,
        'application.reject': (x: string) => `${x} kullanıcısının eğitmen başvurusu reddedildi`
      }
    },
    setup: {
      howTo: 'Nasıl kurulur',
      server: {
        title: 'Sunucu (Supabase)',
        status: 'Durum',
        connected: 'Bağlı',
        missing: 'Bağlı değil',
        project: 'Proje',
        modes: {
          live: 'İçerik ve forum Supabase’de. Kaydettiğin anda sitede; public/content/ dosyaları yedek.',
          local: 'Supabase olmadan forum bu tarayıcıda bir demo, kayıtlar da bu bilgisayardaki public/content/ klasörüne gider.',
          static: 'Supabase olmadan bu derlenmiş site içeriği sadece gösterebilir. Forum her ziyaretçinin tarayıcısında bir demo.'
        },
        steps: [
          'supabase.com’da ücretsiz bir proje aç.',
          'SQL Editor → New query: depodaki supabase/schema.sql dosyasını yapıştır ve çalıştır.',
          'Project Settings → API: Project URL’yi ve publishable key’i kopyala.',
          '.env dosyasına VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY olarak yaz, npm run dev’i yeniden başlat. GitHub’da depo değişkeni olarak ekle.'
        ]
      },
      discord: {
        title: 'Discord ile giriş',
        body: 'Üyeler Discord hesaplarıyla giriş yapar; Discord ile konuşmayı Supabase yürütür ve client secret onda durur.',
        callback: 'Discord Developer Portal → OAuth2 → Redirects: bu adresi ekle',
        siteUrl: 'Supabase → Authentication → URL Configuration → Redirect URLs: bunu ekle (sitenin adresi, ** dahil)',
        needServer: 'Önce Supabase’i bağla; kaydedilecek adresler o zaman burada görünür.',
        steps: [
          'Discord Developer Portal: New Application, sonra OAuth2. Yukarıdaki Discord yönlendirme adresini ekle; Client ID ve Client Secret’ı kopyala.',
          'Supabase → Authentication → Sign In / Providers → Discord: aç, Client ID ve Client Secret’ı yapıştır, kaydet.',
          'Supabase → Authentication → URL Configuration: Site URL’ye GitHub Pages adresini yaz. Redirect URLs’e http://localhost:5173/** ve sonuna /** eklenmiş GitHub Pages adresini ekle.',
          'Sitede bir kez giriş yap; rolün yokken bu sayfada çıkan SQL satırıyla kendini yönetici yap.'
        ]
      },
      rawg: {
        title: 'RAWG',
        body: 'Oyun aramak ve kapak, yıl, tür bilgilerini doldurmak için. Anahtar bu tarayıcıda kalır.',
        key: 'API anahtarı',
        getKey: 'Ücretsiz anahtar al',
        test: 'Kaydet ve test et',
        ok: 'Anahtar çalışıyor.',
        failed: 'RAWG anahtarı reddetti.'
      },
      backup: {
        title: 'Yedek',
        body: 'İçeriği sitede şu an nasılsa öyle indir. Dosyaları public/content/ klasörüne koyup commit’lersen depo da güncel kalır.'
      }
    }
  },

  profile: {
    title: 'Profilim',
    open: 'Profilim',
    lead: 'Seviyen, bugünün görevleri ve daha çok XP kazanmanın yolları.',
    signedOutTitle: 'Profilini görmek için giriş yap',
    signedOutBody: 'XP, seviye ve günlük görevler hesabına bağlıdır.',
    settings: 'Ayarlar ve hesap',
    settingsNote: 'Dil, ses ve hesabını silme mürettebat panelinde.',
    recentTitle: 'Son kazanımlar',
    howTitle: 'XP nasıl kazanılır',
    how: {
      lesson: 'Akademi’de bir dersi bitir.',
      quiz: 'Bir dersin sınavını ilk kez geç.',
      course: 'Bir kursun bütün derslerini bitir.',
      thread: 'Forumda konu aç.',
      reply: 'Forumda yanıt yaz.',
      trivia: 'Bir bilgi yarışması turu oyna. Günde bir kez.',
      daily: 'Giriş yapmışken siteye gel. Günde bir kez.',
      streak: 'Yedi gün üst üste gel. 14, 21 ve sonraki katlarda yine.',
      wizard: 'Oyun sihirbazını bitir. Günde bir kez.',
      check: 'Kayıt kontrolünü çalıştır. Günde bir kez.',
      profile: 'Bir profil arka planı seç. Bir kez.'
    },
    forumCap: (n: number) => `Konu ve yanıtlar birlikte günde en fazla ${n} XP verir.`,
    ownCourse: 'Kendi kursunun dersleri puan vermez.'
  },

  quests: {
    title: 'Bugünün görevleri',
    progress: (done: number, total: number) => `${total} görevden ${done} tanesi tamam`,
    allDone: 'Bugünkü hepsi tamam',
    done: 'Yapıldı',
    todo: 'Yapılmadı',
    items: {
      daily: { title: 'Günlük ziyaret', hint: 'Giriş yapmışken siteyi açınca sayılır.' },
      trivia: { title: 'Bilgi yarışması oyna', hint: 'Bir tur yeter.' },
      wizard: { title: 'Oyun sihirbazını kullan', hint: 'Soruları yanıtla, önerilerini al.' },
      check: { title: 'Kayıt kontrolünü çalıştır', hint: 'Akademi’de bir kaydı denetle.' },
      reply: { title: 'Forumda yanıt yaz', hint: 'Birine yardım et ya da bir konuya katıl.' },
      lesson: { title: 'Bir ders bitir', hint: 'Akademi’deki herhangi bir ders.' }
    },
    streakTitle: 'Seri',
    streakDays: () => 'gün üst üste',
    streakNext: (days: number, xp: number) =>
      days === 1 ? `Yarın gel: +${xp} XP.` : `+${xp} XP için ${days} gün daha üst üste gel.`,
    streakNone: (xp: number) => `Yedi gün üst üste gel, +${xp} XP kazan.`,
    weekLabel: 'Son yedi gün',
    streakToast: (days: number, xp: number) => `${days} gün üst üste! +${xp} XP`
  }
}
