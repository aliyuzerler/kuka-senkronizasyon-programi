# Faz 06 ayrıntılı test raporu

15 Aralık 2026 | Windows | Node 24.24.0 | pnpm 11.25.0 | CMake 4.4.4 | GNU C++ 16.2.0 | Electron 39.8.10

**Karar:** Faz 06 sanal telemetri, teşhis, kayıt ve tekrar oynatma yazılım testleri PASS. Kullanıcı uygulama deneyi bekleniyor. Gerçek kontrolör telemetrisi, fiziksel eksen/TCP/I/O, cihaz saati ve ağ gecikmesi doğrulanmadı.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| `pnpm install --frozen-lockfile` | Kilit dosyası tutarlı | Değişiklik gerekmedi | PASS | [Bağımlılıklar](FAZ-06-deps.txt) |
| Temiz CMake yapılandırma ve C++20 derleme | Çekirdek ve test ikilileri oluşur | Yapılandırma ve 7/7 derleme adımı geçti | PASS | [Yapılandırma](FAZ-06-core-config.txt), [derleme](FAZ-06-core-build.txt) |
| Temiz yapı için CTest | 3 test geçer | 3/3 geçti | PASS | [CTest](FAZ-06-ctest.txt) |
| 1/3/6 sanal protokol senaryosu ve hatalı istekler | Deterministik sonuç, hatalı girdiye ret | Beş senaryo ve hata testleri geçti | PASS | [Protokol](FAZ-06-protocol.txt) |
| TypeScript ve Vite üretim derlemesi | Uygulama ve telemetri görünümü paketlenir | Derleme geçti; 3.08 MB ana JS için boyut uyarısı var | PASS | [Derleme](FAZ-06-build.txt) |
| 1, 3 ve 6 sanal robotun anlık görüntüleri | Her robot için sürümlü örnek; fiziksel alanlar bilinmiyor | Kaynak `simulation`, eksen/TCP/I/O/mod `null`, normal teşhis boş | PASS | [30 birim testi](FAZ-06-unit.txt), [telemetri test kaynağı](../apps/desktop/src/telemetry.test.ts) |
| Sıra 1, 3, 2, 3 ve bağımsız alma zamanları | Eksik, gecikmiş, sırasız, yinelenen ve zaman gerilemesi ayrı olaylar | Beklenen olay türleri ve 300.000.000 ns gecikme görüldü | PASS | [Birim testi](FAZ-06-unit.txt), [teşhis kaynağı](../apps/desktop/telemetry.cjs) |
| `stale` kalite ve yanlış robot/eksen/fazla alan | Kalite ayrı olay; şema dışı örnek reddi | Kalite olayı çıktı, R07 ve fiziksel alan enjeksiyonu reddedildi | PASS | [Birim testi](FAZ-06-unit.txt) |
| SQLite şema 4 kataloğu → şema 5 ve telemetri kaydı | Eski katalog korunur; kayıt tekrar okunur | Katalog kaldı; iki örnek aynı sırayla ve aynı SHA-256 ile açıldı | PASS | [Birim testi](FAZ-06-unit.txt) |
| Saklanan JSON'un sonradan değiştirilmesi | Bütünlük denetimi açmayı reddeder | SHA-256 uyuşmazlığıyla reddedildi | PASS | [Birim testi](FAZ-06-unit.txt) |
| Yabancı IPC çerçevesi, R07, tanımsız arıza ve fazladan alan | İstek reddedilir | Hepsi reddedildi | PASS | [Birim testi](FAZ-06-unit.txt), [IPC test kaynağı](../apps/desktop/src/ipc.test.ts) |
| Electron'da 6 robot `stale` kaydı | 7 aşama × 6 robot = 42 örnek, son aşamada R06 eski veri | 42 örnek, R06 `stale`, fiziksel alanlar `null` | PASS | [Electron testi](FAZ-06-electron.txt), [ekran](FAZ-06-telemetry.png), [entegrasyon kaynağı](../apps/desktop/desktop-integration.cjs) |
| Kaydedilmiş oturumu oynatma, çevrimdışı yenileme ve uygulamayı açma | Son aşamaya ilerler, aynı 42 örnek korunur | Oynatma ve yeniden açma geçti | PASS | [Electron testi](FAZ-06-electron.txt) |
| Faz 05 katalog, Faz 04 KRL, Faz 03 1/3/6 panel ve TCP yoklaması | Önceki davranışlar ve en fazla 6 sınırı korunur | Tümü geçti; yerel TCP sunucusu 0 uygulama baytı gördü | PASS | [Electron testi](FAZ-06-electron.txt), [katalog](FAZ-06-catalog-regression.png), [KRL](FAZ-06-krl-regression.png) |
| Faz 00 HTML prototipi ve 6 profil | 1/3/6 senaryolar ve çevrimdışı envanter çalışır | Geçti; uzak istek 0 | PASS | [HTML testi](FAZ-06-phase00.txt), [envanter testi](FAZ-06-inventory.txt) |
| Gerçek KRC2/KRC4 telemetri, eksen/TCP/I/O ve cihaz saati | Belgeli servis ve kontrolörle bağımsız karşılaştırma | Kontrolör, KSS ve servis verisi yok | BLOCKED, saha doğrulaması | [Sözleşme sınırı](../docs/FAZ-06-SOZLESME.md) |
| Kullanıcının masaüstü denemesi | 6 robot kaydı, eski veri ve tekrar oynatmayı gözler | Kullanıcı gözlemi henüz alınmadı | PENDING | Aşağıdaki deneme adımları |

`pnpm test` 8 dosyada 30 testi geçti. Teşhis testindeki gecikme ve sıra kusurları açıkça hazırlanmış sanal girdilerdir. Mevcut C++ senaryo projeksiyonunda örnek ve alma zamanı eşittir; buradan gerçek iletişim gecikmesi çıkarılamaz. Sanal `alarms=[]` değeri gerçek kontrolörde alarm yokluğu anlamına gelmez.

İlk Electron test koşusunda test betiğinin `recorded` değişkeni tarayıcı bağlamında tanımlı olmadığı için yeniden açma denetimi başarısız oldu. Oturum kimliği açık argüman olarak geçirildi ve tüm entegrasyon yeniden çalıştırılıp geçti. Ürün işlevinde gözlenmiş bir hata değildi.

## Kullanıcı deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 06 · EN FAZLA 6 ROBOT` görünmelidir. En alttaki **Telemetri ve teşhis** bölümüne inin.
2. Robot sayısı `6`, senaryo **Son robotun verisi eskir** olsun. **Sanal oturumu kaydet** düğmesine basın. `42 kayıtlı örnek` ve `7 teşhis olayı` görünmelidir. Bu olayların altısı başlangıçtaki bağlantısız sanal durumdur.
3. Tekrar oynatma adımında **7. Arıza sonrası** seçin. R06 satırı **Eski veri**, adaptör sırası `2`, örnek sırası `7` olmalı; eksen/TCP/I/O **Bilinmiyor** görünmelidir.
4. **Oynat** düğmesine basın. Görünüm baştan son aşamaya ilerlemelidir. Uygulamayı kapatıp yeniden açın; kayıtlı oturumu seçtiğinizde aynı örnekler geri gelmelidir.

Bu deneme gerçek robot bağlantısı veya fiziksel ölçüm içermez. [Örnek senaryo](../scenarios/phase06-six-stale.json) C++ sanal çekirdeğinin girdi sözleşmesidir.
