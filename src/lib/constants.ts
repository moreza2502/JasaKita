// icon = identifier ikon Lucide (lihat src/components/Icon.tsx)
export interface Cat { name: string; icon: string; items: string[]; extra?: boolean }
export interface Group { id: string; name: string; icon: string; cats: Cat[] }
const C = (name: string, icon: string, items: string[], extra = false): Cat => ({ name, icon, items, extra });

export const GROUPS: Group[] = [
  { id: 'A', name: 'Perbaikan, Rumah & Teknis', icon: 'wrench', cats: [
    C('Servis Elektronik', 'plug', ['Cuci & Servis AC', 'Servis Kulkas & Freezer', 'Servis Mesin Cuci', 'Servis TV & Perangkat Audio', 'Servis Kipas Angin & Dispenser', 'Servis Pompa Air', 'Servis Water Heater & Kompor Gas', 'Servis Microwave & Peralatan Dapur']),
    C('Pertukangan & Listrik', 'hammer', ['Instalasi & Perbaikan Listrik', 'Perbaikan Atap & Kebocoran', 'Tukang Ledeng & Pipa Mampet', 'Pengecatan Dinding & Rumah', 'Pemasangan Keramik & Plafon', 'Tukang Las (Pagar, Kanopi & Teralis)', 'Tukang Kayu & Perbaikan Furnitur', 'Renovasi Bangunan Harian']),
    C('Kebersihan & Sanitasi', 'brush', ['Bersih Rumah & Apartemen', 'Bersih Kamar Kost Harian', 'Cuci Sofa, Kasur & Karpet (Sedot Tungau)', 'Sedot WC & Pelancaran Saluran', 'Pengendalian Hama (Pest Control & Fogging)', 'Perawatan Taman & Potong Rumput', 'Poles Lantai Marmer & Granit']),
    C('Asisten Rumah Tangga', 'house', ['Asisten Rumah Tangga (ART) Harian', 'Asisten Rumah Tangga (ART) Bulanan', 'Jasa Cuci & Setrika Panggilan', 'Juru Masak Rumah Tangga', 'Supir Pribadi Harian', 'Tenaga Keamanan / Penjaga Rumah']),
    C('Komputer, HP & Jaringan', 'laptop', ['Servis Laptop & Komputer (PC)', 'Instal Ulang Sistem & Pemulihan Data', 'Servis HP & Tablet', 'Instalasi & Pengaturan Wi-Fi / Jaringan', 'Pasang & Perbaikan CCTV', 'Rakit PC & Upgrade Perangkat Keras']),
  ] },
  { id: 'B', name: 'Keluarga, Kesehatan & Perawatan', icon: 'stethoscope', cats: [
    C('Penitipan & Pendampingan', 'baby', ['Penitipan Anak & Balita', 'Pengasuh Anak (Babysitter)', 'Pendamping Pasien Rumah Sakit', 'Perawatan Lansia (Home Care)', 'Perawat Medis Panggilan ke Rumah']),
    C('Kecantikan & Perawatan Diri', 'scissors', ['Penata Rias (Makeup Artist / MUA)', 'Potong Rambut & Creambath Panggilan', 'Perawatan Kuku (Manicure & Pedicure)', 'Perawatan Wajah (Facial) di Rumah', 'Sambung Bulu Mata (Eyelash Extension)']),
    C('Kesehatan & Kebugaran', 'heart-pulse', ['Pijat Refleksi & Kebugaran Panggilan', 'Pijat Ibu Hamil & Pasca Melahirkan', 'Fisioterapi ke Rumah', 'Bekam & Akupunktur Panggilan', 'Pelatih Kebugaran Pribadi (Personal Trainer)', 'Konseling Psikologi & Keluarga']),
    C('Perawatan Hewan', 'paw', ['Perawatan & Mandi Hewan (Grooming) Panggilan', 'Penitipan Hewan Peliharaan (Pet Hotel)', 'Dokter Hewan Panggilan ke Rumah', 'Pelatihan Hewan Peliharaan', 'Antar-Jemput Hewan Peliharaan']),
  ] },
  { id: 'C', name: 'Transportasi & Otomotif', icon: 'car', cats: [
    C('Otomotif & Darurat', 'gauge', ['Cuci & Salon Mobil/Motor Panggilan', 'Ganti Oli & Aki di Lokasi', 'Servis Motor Panggilan', 'Servis Mobil & Tune-Up Panggilan', 'Tambal Ban & Derek Darurat', 'Pasang Kaca Film & Audio Mobil']),
    C('Pindahan & Angkut Barang', 'truck', ['Jasa Pindahan Rumah & Kantor', 'Jasa Pindahan Kamar Kost', 'Sewa Mobil Pikap + Supir', 'Sewa Truk Engkel / Boks', 'Jasa Tenaga Angkut (Helper)', 'Kurir Barang Besar Dalam Kota']),
    C('Biro Jasa & Perjalanan', 'luggage', ['Pengurusan STNK, BPKB & SIM', 'Pengurusan Paspor & Visa', 'Sewa Mobil + Supir Harian', 'Pemandu Wisata Lokal (Tour Guide)', 'Jasa Titip (Jastip) & Belanja Harian']),
  ] },
  { id: 'D', name: 'Bisnis, Keuangan & Digital', icon: 'briefcase', cats: [
    C('Akuntansi & Pajak', 'receipt', ['Penyusunan Laporan Keuangan UMKM', 'Jasa Pembukuan Bulanan', 'Pelaporan SPT Tahunan & Masa (PPh/PPN)', 'Konsultasi & Pendampingan Pajak', 'Perhitungan HPP & Audit Internal', 'Pengaturan Sistem Akuntansi']),
    C('Legalitas & Perizinan', 'scale', ['Pendirian PT, PT Perorangan & CV', 'Pembuatan NIB & Perizinan OSS', 'Pendaftaran Merek Dagang (HAKI)', 'Pengurusan Sertifikat Halal', 'Pengurusan Izin Edar PIRT & BPOM', 'Pembuatan Kontrak & Perjanjian Hukum']),
    C('Desain Grafis & Kreatif', 'palette', ['Desain Logo & Identitas Merek', 'Desain Kemasan (Packaging) & Label', 'Desain Konten Media Sosial', 'Desain Brosur, Spanduk & Katalog', 'Ilustrasi & Karikatur', 'Desain Interior & Arsitektur 3D']),
    C('Website & Aplikasi', 'globe', ['Pembuatan Landing Page Promosi', 'Pembuatan Website Profil Usaha', 'Pembuatan Toko Online (E-Commerce)', 'Pengembangan Aplikasi Android & iOS', 'Pembuatan Sistem Kasir (POS) & Gudang', 'Perbaikan & Pemeliharaan Website']),
    C('Pemasaran Digital', 'megaphone', ['Pengelolaan Akun Media Sosial', 'Jasa Iklan Instagram & Facebook (Meta Ads)', 'Jasa Iklan TikTok & Google (Ads)', 'Optimasi Toko Shopee & Tokopedia', 'Optimasi Mesin Pencari (SEO) & Artikel', 'Pemandu Siaran Langsung (Live Host)']),
    C('Fotografi & Videografi', 'camera', ['Foto Produk & Katalog UMKM', 'Editing Video Reels & TikTok', 'Dokumentasi Pernikahan & Lamaran', 'Foto Wisuda & Keluarga', 'Pembuatan Video Profil Perusahaan', 'Jasa Foto & Video Udara (Drone)']),
  ] },
  { id: 'E', name: 'Pendidikan, Acara & Gaya Hidup', icon: 'party', cats: [
    C('Les Privat & Pelatihan', 'book', ['Les Privat SD, SMP & SMA', 'Guru Mengaji Panggilan', 'Kursus Bahasa Inggris & Bahasa Asing', 'Kursus Musik (Gitar, Piano & Vokal)', 'Pelatihan Komputer & Desain', 'Bimbingan Persiapan Ujian & CPNS']),
    C('Acara & Hiburan', 'mic', ['Penyelenggara Acara (Event & Wedding Organizer)', 'Pembawa Acara (MC)', 'Sewa Tenda, Kursi & Dekorasi', 'Sewa Tata Suara (Sound System) & Pencahayaan', 'Jasa Katering Harian & Prasmanan', 'Hiburan Ulang Tahun (Badut & Sulap)']),
    C('Jahit, Laundry & Perbaikan', 'shirt', ['Jahit & Permak Pakaian', 'Laundry Kiloan & Satuan Antar-Jemput', 'Cuci & Cat Ulang Sepatu / Tas', 'Servis Koper & Ritsleting', 'Servis Jam Tangan & Kacamata', 'Pembuatan Seragam & Sablon Kaos']),
    C('Penulisan & Penerjemah', 'pen', ['Penerjemah Tersumpah (Sworn Translator)', 'Penerjemah Bahasa Asing Umum', 'Penyuntingan & Parafrase Karya Ilmiah', 'Pembuatan CV & Surat Lamaran Kerja', 'Penulisan Naskah Iklan (Copywriting)', 'Transkripsi Audio & Subtitle Video']),
  ] },
  // Kategori tambahan sebagai bahan pertimbangan Admin (bisa disetujui / ditambah dari menu Admin > Kategori)
  { id: 'F', name: 'Kategori Tambahan (Usulan)', icon: 'sparkles', cats: [
    C('Penjualan & Sales Freelance', 'handshake', ['Sales Freelance B2B', 'Telemarketing & Follow Up Pelanggan', 'Reseller & Dropship Produk', 'Agen Properti & Pemasaran Perumahan'], true),
    C('Pertanian & Perkebunan', 'wheat', ['Jasa Tanam & Panen Harian', 'Perawatan Kebun & Pemangkasan Pohon', 'Konsultasi Pertanian Organik', 'Instalasi Irigasi & Greenhouse'], true),
    C('Arsitek & Konstruksi', 'building', ['Gambar Kerja & Desain Rumah', 'Pengurusan PBG / IMB', 'Penyusunan RAB & Pengawasan Proyek', 'Jasa Survei & Pengukuran Tanah'], true),
    C('Energi & Panel Surya', 'sun', ['Pasang Panel Surya', 'Instalasi Genset & UPS', 'Audit Hemat Energi Rumah'], true),
    C('Keamanan & Smart Home', 'lock', ['Pasang Smart Lock & Alarm', 'Home Automation & Sensor', 'Pasang Interkom & Video Doorbell'], true),
    C('Daur Ulang & Lingkungan', 'recycle', ['Angkut Sampah & Barang Bekas', 'Pembersihan Pasca Renovasi', 'Pengelolaan Limbah & Bank Sampah'], true),
    C('Kerajinan & Seni', 'drama', ['Desain Busana Custom', 'Kerajinan Tangan & Souvenir', 'Lukisan & Mural Dinding', 'Penari & Musisi Panggilan'], true),
  ] },
];
export const WARRANTY_PRESETS = [0, 7, 14, 30];
/** Batas jumlah listing yang dikirim ke /api/ai/match (dipakai klien & validasi server). */
export const MATCH_MAX_SERVICES = 150;
export const APP_VERSION = '1.4.0';
