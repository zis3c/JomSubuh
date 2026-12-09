export type LandingLang = 'ms' | 'en';

export interface LandingFeature {
  icon: 'clock' | 'map' | 'camera' | 'flame';
  span: string;
  title: string;
  desc: string;
}

export interface LandingRule {
  title: string;
  desc: string;
}

export interface LandingHadith {
  source: string;
  url: string;
  title: string;
  quote: string;
}

export interface LandingInstallCard {
  device: string;
  steps: string;
}

export interface LandingFaq {
  q: string;
  a: string;
  link?: { label: string; href: string };
}

export interface LandingContent {
  eyebrow: string;
  heroTitle1: string;
  heroTitle2: string;
  heroSub: string;
  scrollLabel: string;
  sec2Tag: string;
  sec2Title: string;
  sec2Desc: string;
  tutorialTag: string;
  tutorialTitle: string;
  tutorialDesc: string;
  features: LandingFeature[];
  rulesTag: string;
  rulesTitle: string;
  rulesDesc: string;
  rules: LandingRule[];
  whyTag: string;
  whyTitle: string;
  whyBody1: string;
  whyBody2: string;
  whyQuote: string;
  hadithTag: string;
  hadithTitle: string;
  hadithDesc: string;
  hadiths: LandingHadith[];
  installTag: string;
  installTitle: string;
  installDesc: string;
  installCards: LandingInstallCard[];
  sec4Tag: string;
  sec4Title: string;
  faqs: LandingFaq[];
}

export const LANDING_CONTENT: Record<LandingLang, LandingContent> = {
  ms: {
    eyebrow: 'Subuh macam Jumaat',
    heroTitle1: 'Mulakan hari dengan ',
    heroTitle2: 'Subuh yang konsisten.',
    heroSub:
      'JomSubuh membantu anda membina tabiat solat Subuh berjemaah di surau atau masjid berdekatan dengan waktu JAKIM, pengesanan lokasi automatik, dan rekod peribadi.',
    scrollLabel: 'Skrol ke bawah',
    sec2Tag: 'CIRI TERAS',
    sec2Title: 'Direka khas untuk ketenangan waktu Subuh',
    sec2Desc: 'Setiap fungsi wujud untuk membantu anda kekal konsisten ke masjid setiap pagi.',
    tutorialTag: 'TUTORIAL',
    tutorialTitle: 'Lihat JomSubuh beraksi',
    tutorialDesc:
      'Video 36 saat: kenapa ia dibina, dan cara merekod Subuh di masjid dalam empat langkah. Video dalam Bahasa Melayu.',
    features: [
      {
        icon: 'clock',
        span: 'md:col-span-2',
        title: 'Waktu Subuh & Syuruk Rasmi JAKIM',
        desc: 'Tetingkap waktu Subuh ditarik terus mengikut zon lokasi anda secara automatik supaya anda sentiasa peka bila waktu bermula dan berakhir.',
      },
      {
        icon: 'map',
        span: 'md:col-span-1',
        title: 'Kesan Surau & Masjid Terdekat',
        desc: 'Kenal pasti surau atau masjid paling hampir dengan lokasi anda menggunakan data OpenStreetMap, lengkap dengan jarak dan pautan arah peta.',
      },
      {
        icon: 'camera',
        span: 'md:col-span-1',
        title: 'Bukti Foto Persekitaran Masjid',
        desc: 'Rakam gambar suasana atau bangunan masjid terus dalam aplikasi dalam radius 150m tanpa perlu imbas kod QR.',
      },
      {
        icon: 'flame',
        span: 'md:col-span-2',
        title: 'Rekod Istiqamah & Streak Peribadi',
        desc: 'Jejak konsistensi 14 hari dan streak Subuh anda secara peribadi. Tiada papan markah awam dan tiada perbandingan sosial yang menekan.',
      },
    ],
    rulesTag: 'SYARAT PENGESAHAN',
    rulesTitle: '5 syarat untuk rekod Subuh yang sah',
    rulesDesc:
      'Setiap kehadiran disemak secara automatik bagi memastikan rekod Subuh berjemaah anda telus dan tepat.',
    rules: [
      {
        title: '15 minit selepas azan Subuh',
        desc: 'Rekod Subuh hanya dibuka selama 15 minit bermula waktu azan Subuh (tempoh solat sunat dan persediaan jemaah). Selepas 15 minit, rekod dikira lewat.',
      },
      {
        title: 'Berada di masjid atau surau (150m)',
        desc: 'Lokasi semasa mesti berada dalam lingkungan 150 meter daripada masjid atau surau berdaftar yang dikesan secara automatik.',
      },
      {
        title: 'Foto terus dari kamera',
        desc: 'Gambar persekitaran atau bahagian luar masjid/surau mesti dirakam terus pada waktu itu juga tanpa muat naik daripada galeri.',
      },
      {
        title: 'Gambar unik setiap hari',
        desc: 'Setiap gambar disemak supaya tidak berulang atau menggunakan semula foto daripada hari-hari sebelumnya.',
      },
      {
        title: 'Satu rekod sah sehari',
        desc: 'Hanya satu kehadiran Subuh berjemaah yang sah direkodkan bagi setiap tarikh untuk membina streak harian anda.',
      },
    ],
    whyTag: 'PRINSIP KAMI',
    whyTitle: 'Kenapa JomSubuh dibina seketat ini?',
    whyBody1:
      'Islam mengajar kita tentang disiplin, kesungguhan, dan menjaga amanah waktu. Solat Subuh berjemaah di masjid bukan sekadar rutin harian, tetapi ukuran kekuatan jiwa seorang Muslim pada permulaan hari.',
    whyBody2:
      'Lihat sahaja keteguhan saudara kita di Gaza dan umat Islam sejati yang terus memelihara solat Subuh berjemaah 40 hari berturut-turut, malah setiap hari sepanjang hayat demi Islam walau dalam apa jua keadaan.',
    whyQuote:
      'Jika kita mampu memberi alasan untuk lewat, aplikasi ini tidak akan membantu kita berubah. Ketetapan 15 minit selepas azan, radius 150m, dan kamera langsung wujud supaya setiap rekod anda benar-benar jujur.',
    hadithTag: 'FADILAT SUBUH BERJEMAAH',
    hadithTitle: 'Keutamaan menjaga solat Subuh',
    hadithDesc: 'Peringatan daripada hadis sahih sebagai penguat semangat untuk melangkah ke masjid setiap fajar.',
    hadiths: [
      {
        source: 'Sahih Muslim (656)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Pahala beribadah sepanjang malam',
        quote:
          'Barang siapa yang solat Isyak berjemaah, seolah-olah dia bangun beribadah separuh malam. Dan barang siapa yang solat Subuh berjemaah, seolah-olah dia solat sepanjang malam.',
      },
      {
        source: 'Sahih al-Bukhari (574)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Jaminan syurga al-Bardain',
        quote:
          'Barang siapa yang menunaikan solat al-Bardain (iaitu solat Subuh dan solat Asar), maka dia akan masuk ke dalam syurga.',
      },
      {
        source: 'Sahih Muslim (725)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Lebih baik daripada dunia',
        quote:
          'Dua rakaat sunat Fajar (sebelum solat Subuh) itu lebih baik daripada dunia dan segala apa yang ada di dalamnya.',
      },
    ],
    installTag: 'PASANG DI TELEFON',
    installTitle: 'Gunakan seperti aplikasi telefon biasa',
    installDesc:
      'Tidak perlu muat turun fail besar atau ke gedung aplikasi. Pasang terus dari pelayar telefon anda dalam beberapa saat.',
    installCards: [
      {
        device: 'Android (Chrome)',
        steps: 'Tekan ikon menu tiga titik di penjuru kanan atas pelayar, kemudian pilih "Install app" atau "Add to Home screen".',
      },
      {
        device: 'iPhone (Safari)',
        steps: 'Tekan ikon Kongsi (Share) di bahagian bawah skrin, tatal ke bawah dan pilih "Add to Home Screen".',
      },
    ],
    sec4Tag: 'SOALAN LAZIM',
    sec4Title: 'Kenapa JomSubuh dibina begini?',
    faqs: [
      {
        q: 'Apakah tujuan utama projek JomSubuh?',
        a: 'Untuk membantu umat Islam membina tabiat dan konsistensi menunaikan solat Subuh berjemaah di surau atau masjid dengan rekod peribadi yang jujur, tanpa bergantung kepada pihak masjid.',
      },
      {
        q: 'Kenapa fokus kepada solat Subuh sahaja?',
        a: 'Subuh ialah waktu yang paling mencabar untuk bangun dan berjemaah. Dengan memfokuskan 100% kepada Subuh, aplikasi kekal bersih, ringan, dan tidak serabut dengan terlalu banyak menu.',
      },
      {
        q: 'Kenapa guna aplikasi web dan bukan muat turun dari Play Store atau App Store?',
        a: 'Projek ini dibangunkan secara persendirian dengan bajet kecil untuk menampung kos pelayan dan domain sahaja. Menerbitkan aplikasi di gedung rasmi memerlukan yuran pendaftaran pembangun serta semakan tambahan, manakala aplikasi web membolehkan anda memasang JomSubuh terus dari pelayar telefon secara percuma.',
      },
      {
        q: 'Adakah gambar dan rekod kehadiran saya dikongsi kepada orang ramai?',
        a: 'Tidak. Semua rekod dan gambar bukti adalah peribadi untuk akaun Google anda sahaja. Tiada suapan sosial, tiada papan markah awam, dan tiada pengecaman wajah.',
      },
      {
        q: 'Perlukah pihak masjid memasang kod QR atau sebarang sistem?',
        a: 'Tidak perlu. JomSubuh berfungsi secara bebas menggunakan waktu JAKIM, lokasi peranti, dan tangkapan kamera terus di lokasi.',
      },
      {
        q: 'Apa bezanya JomSubuh dengan aplikasi ibadah lain seperti Qiyam App?',
        a: 'Kebanyakan aplikasi ibadah atau penjejak solat (seperti Qiyam App) merangkumi kesemua 5 waktu atau amalan sunat menggunakan tanda semak manual yang bergantung pada rekod kendiri. JomSubuh pula ialah PWA ringan (pasang terus daripada pelayar tanpa APK atau gedung aplikasi) yang memfokuskan khusus pada solat Subuh berjemaah dengan pengesahan automatik iaitu tempoh ketat 15 minit selepas azan, radius 150m dari masjid, dan foto kamera langsung.',
      },
      {
        q: 'Bolehkah saya menyumbang kepada projek JomSubuh?',
        a: 'Boleh! JomSubuh ialah projek sumber terbuka. Anda dialu-alukan untuk melaporkan pepijat, mencadangkan idea baharu, atau menghantar pull request terus di repositori GitHub di',
        link: { label: 'github.com/zis3c/JomSubuh', href: 'https://github.com/zis3c/JomSubuh' },
      },
    ],
  },
  en: {
    eyebrow: 'Subuh like Jumaat',
    heroTitle1: 'Begin your morning with ',
    heroTitle2: 'consistent Subuh.',
    heroSub:
      'JomSubuh helps you build a steady habit of praying Subuh at your nearby surau or mosque with official JAKIM prayer windows, automatic location detection, and private records.',
    scrollLabel: 'Scroll down',
    sec2Tag: 'CORE FEATURES',
    sec2Title: 'Purpose-built for quiet dawn consistency',
    sec2Desc: 'Every feature serves one goal: helping you show up at the mosque each Subuh without clutter.',
    tutorialTag: 'TUTORIAL',
    tutorialTitle: 'See JomSubuh in action',
    tutorialDesc:
      'A 36-second walkthrough: why it exists, and how to record Subuh at the mosque in four steps. The video is in Malay.',
    features: [
      {
        icon: 'clock',
        span: 'md:col-span-2',
        title: 'Official JAKIM Subuh & Syuruk Window',
        desc: 'Automatically resolves your Malaysian prayer zone from your location and shows your daily Subuh-to-Syuruk window clearly.',
      },
      {
        icon: 'map',
        span: 'md:col-span-1',
        title: 'Nearest Surau & Mosque Lock',
        desc: 'Automatically locks onto the closest surau or mosque using OpenStreetMap data, with distance and one-tap map directions.',
      },
      {
        icon: 'camera',
        span: 'md:col-span-1',
        title: 'In-App Mosque Exterior Capture',
        desc: 'Capture a fresh photo of the mosque surroundings within 150m directly in-app, with no QR codes needed.',
      },
      {
        icon: 'flame',
        span: 'md:col-span-2',
        title: 'Private Consistency & Subuh Streaks',
        desc: 'Track your 14-day consistency and personal streak privately. No public leaderboards and no social pressure.',
      },
    ],
    rulesTag: 'VERIFICATION RULES',
    rulesTitle: '5 rules for a valid Subuh record',
    rulesDesc:
      'Every Subuh record is verified automatically to keep your congregational Subuh habit honest and accurate.',
    rules: [
      {
        title: '15 minutes after Subuh Azan',
        desc: 'Subuh recording is only open for 15 minutes from the Subuh Azan (time for sunnah prayer and congregation). After 15 minutes, it counts as late.',
      },
      {
        title: 'Inside a mosque or surau (150m)',
        desc: 'Your current location must be within 150 meters of a registered mosque or surau detected automatically.',
      },
      {
        title: 'Live camera capture only',
        desc: 'A photo of the mosque or surau exterior must be taken live in the moment with no gallery uploads allowed.',
      },
      {
        title: 'Unique photo every day',
        desc: 'Each photo is checked to ensure it is not repeated or reused from previous days.',
      },
      {
        title: 'One valid record per day',
        desc: 'Only one verified congregational Subuh attendance is recorded per date to build your daily streak.',
      },
    ],
    whyTag: 'OUR PRINCIPLE',
    whyTitle: 'Why is JomSubuh built this strict?',
    whyBody1:
      'Islam teaches discipline, sincerity, and honoring the trust of time. Praying Subuh in congregation at the mosque is not just a habit, it is the true measure of a Muslim’s resolve at the start of every day.',
    whyBody2:
      'Look at the steadfastness of our brothers and sisters in Gaza and true believers who guard their congregational Subuh for 40 straight days, and every single day of their lives for the sake of Islam regardless of hardship.',
    whyQuote:
      'If an app lets us bend the rules when we are late, it will never help us grow. The strict 15-minute post-azan window, 150m radius, and live camera exist so every record you earn is genuinely honest.',
    hadithTag: 'VIRTUES OF SUBUH',
    hadithTitle: 'Why guarding Subuh matters',
    hadithDesc: 'Authentic prophetic reminders to strengthen your intention every dawn.',
    hadiths: [
      {
        source: 'Sahih Muslim (656)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Reward of praying the entire night',
        quote:
          'Whoever prays Isha in congregation is as if he stood in prayer for half the night, and whoever prays Fajr in congregation is as if he prayed the entire night.',
      },
      {
        source: 'Sahih al-Bukhari (574)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Promise of Paradise for al-Bardain',
        quote:
          'Whoever prays the two cool prayers (Fajr and Asr) will enter Paradise.',
      },
      {
        source: 'Sahih Muslim (725)',
        url: 'https://muftiwp.gov.my/ms/artikel/irsyad-al-hadith',
        title: 'Better than the world',
        quote:
          'The two sunnah rakahs before Fajr are better than this world and everything in it.',
      },
    ],
    installTag: 'INSTALL ON YOUR PHONE',
    installTitle: 'Use it like a native phone app',
    installDesc:
      'No large downloads or app store needed. Install JomSubuh straight from your mobile browser in seconds.',
    installCards: [
      {
        device: 'Android (Chrome)',
        steps: 'Tap the three-dot menu at the top right of Chrome, then choose "Install app" or "Add to Home screen".',
      },
      {
        device: 'iPhone (Safari)',
        steps: 'Tap the Share button at the bottom of Safari, scroll down, and tap "Add to Home Screen".',
      },
    ],
    sec4Tag: 'FREQUENTLY ASKED QUESTIONS',
    sec4Title: 'Why JomSubuh is built this way',
    faqs: [
      {
        q: 'What is the main purpose of JomSubuh?',
        a: 'To help Muslims build consistency in attending Subuh prayer at a surau or mosque with an honest, private personal record, without requiring any mosque-side setup.',
      },
      {
        q: 'Why focus only on Subuh prayer?',
        a: 'Subuh is the hardest prayer to wake up and attend consistently. Focusing exclusively on Subuh keeps the experience calm, minimal, and free from bloat.',
      },
      {
        q: 'Why a web app instead of Play Store or App Store?',
        a: 'This project is independently maintained on a modest personal budget just to cover basic server and domain costs. Publishing on official app stores adds recurring developer fees and review overhead, whereas a web app installs straight from your mobile browser for free.',
      },
      {
        q: 'Are my photos or attendance records shared publicly?',
        a: 'No. Every record and photo stays strictly private to your Google account. There are no public feeds, no leaderboards, and no facial recognition.',
      },
      {
        q: 'Does a mosque need to install QR codes or hardware?',
        a: 'Not at all. JomSubuh works independently using JAKIM prayer times, device location, and live camera capture.',
      },
      {
        q: 'How is JomSubuh different from other prayer apps like Qiyam App?',
        a: 'Most prayer or habit apps (such as Qiyam App) cover all five daily prayers using manual self-reported checkboxes and often require installing a native APK or store app. JomSubuh is a zero-install PWA focused exclusively on congregational Subuh with real-world verification: a strict 15-minute post-azan window, 150m mosque geofence, and live camera capture.',
      },
      {
        q: 'Can I contribute to JomSubuh?',
        a: 'Yes! JomSubuh is open-source. You are welcome to report bugs, suggest improvements, or submit pull requests directly on our GitHub repository at',
        link: { label: 'github.com/zis3c/JomSubuh', href: 'https://github.com/zis3c/JomSubuh' },
      },
    ],
  },
};
