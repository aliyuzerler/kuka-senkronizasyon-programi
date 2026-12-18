# Faz 04 ayrıntılı test raporu

15 Aralık 2026 | Windows | Node 24.24.0 | pnpm 11.25.0 | CMake 4.4.4 | GNU C++ 16.2.0 | Electron 39.8.10 | Monaco 0.58.0

**Karar:** Faz 04 yazılım testleri PASS. Kullanıcı uygulama deneyi bekleniyor. Gerçek KRC2/KRC4 uyumluluğu, KSS derleme, gerçek hareket ve haberleşme doğrulanmadı. Faz 04'ün kabul sınırı sınırlı KRL düzenleme, kayıt ve sembolik sanal izdir. Eski Faz 03 ağ envanteri gerçek robot bağlantısı sayılmaz.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Kilit dosyasıyla `pnpm install --frozen-lockfile` | Bağımlılık sürümleri tutarlı kurulur | Kurulum yeniden çalıştı, değişiklik gerekmedi | PASS | [Bağımlılıklar](FAZ-04-deps.txt) |
| Temiz CMake yapılandırması ve C++20 derlemesi | Çekirdek ve test ikilileri oluşur | Yapılandırma ve 7/7 derleme adımı geçti | PASS | [Yapılandırma](FAZ-04-core-config.txt), [derleme](FAZ-04-core-build.txt) |
| Temiz yapı için CTest sağlık, ret ve sanal kontrolör | Üç test geçer | 3/3 geçti | PASS | [CTest](FAZ-04-ctest.txt) |
| 1, 3 ve 6 sanal robot protokol girdileri; bozuk ve desteklenmeyen istekler | Deterministik JSON, doğru sayı ve durum; hatalı istek reddi | Beş senaryo iki kez aynı yanıtı verdi, hatalı istekler reddedildi | PASS | [Protokol](FAZ-04-protocol.txt) |
| TypeScript ve Vite üretim derlemesi | Uygulama ve yerel Monaco worker paketi oluşur | Derleme geçti; 3.06 MB ana JS için boyut uyarısı var | PASS | [Derleme](FAZ-04-build.txt) |
| Eşleşen `CELL.SRC`/`CELL.DAT`, PTP/LIN/CIRC/WAIT | AST 2 nokta/4 komut; WAIT sonrası 250.000.000 ns; fiziksel hareket yok | Beklenen AST, zaman ve tüm olaylarda `physicalMotion=false` görüldü | PASS | [Birim testi](FAZ-04-unit.txt), [KRL test kaynağı](../apps/desktop/src/krl.test.ts) |
| SRC/DAT ad uyuşmazlığı, yinelenen/eksik nokta, desteklenmeyen hareket ve sistem değişkeni | Satır bazlı hata; sanal iz boş | Hatalar üretildi ve iz boş kaldı | PASS | [Birim testi](FAZ-04-unit.txt), [çözümleyici](../apps/desktop/krl.cjs) |
| Negatif veya 3600 saniyeyi aşan WAIT, 100.000 karakteri aşan ve fazla alanlı istek | Reddedilir | Tümü reddedildi | PASS | [Birim testi](FAZ-04-unit.txt), [KRL test kaynağı](../apps/desktop/src/krl.test.ts) |
| UTF-8 BOM/CRLF, bozuk UTF-8, açık Windows-1252, yanlış uzantı ve ikili içerik | Geçerli dosya korunur; yanlış kodlama ve içerik reddedilir | Kodlama testleri geçti | PASS | [Birim testi](FAZ-04-unit.txt), [dosya test kaynağı](../apps/desktop/src/krl-files.test.ts) |
| Metadata sürüm 1/2 verisi, yeni KRL sürümleri ve çakışan kaydetme | Sürüm 3'e geçiş; geçmiş korunur; eski beklenen sürüm reddedilir | Taşıma, 1→2→3 sürüm zinciri, geri alma ve çatışma testleri geçti | PASS | [Birim testi](FAZ-04-unit.txt), [SQLite test kaynağı](../apps/desktop/src/metadata.test.ts) |
| Ana çerçeve ve yabancı çerçeveden KRL IPC çağrısı; fazladan alan | Yalnızca tanımlı ana çerçeve ve alanlar kabul edilir | Yetkisiz ve genişletilmiş istekler reddedildi | PASS | [Birim testi](FAZ-04-unit.txt), [IPC test kaynağı](../apps/desktop/src/ipc.test.ts) |
| Electron'da Monaco, örnek doğrulama, kaydetme, fark görünümü, sürüm geri alma | Editör açılır, 4 satırlı sembolik iz oluşur, v1/v2 karşılaştırılır, geri alma v3 olur | UI ve IPC akışı geçti; sayfa hatası yok | PASS | [Electron testi](FAZ-04-electron.txt), [entegrasyon kaynağı](../apps/desktop/desktop-integration.cjs) |
| Electron çevrimdışı yeniden yükleme ve yeniden açma | KRL sürümü ve ağ envanteri korunur | v3 KRL ile R06 ağ kaydı tekrar okundu | PASS | [Electron testi](FAZ-04-electron.txt) |
| Önceki fazın 1/3/6 pendant, arıza, ağ kaydı ve yerel TCP yoklaması | Üst sınır 6; ağ yoklaması uygulama baytı göndermez | Önceki akış geçti; yerel test sunucusu 0 uygulama baytı gördü | PASS | [Electron testi](FAZ-04-electron.txt), [entegrasyon kaynağı](../apps/desktop/desktop-integration.cjs) |
| Faz 00 HTML prototipi 1/3/6 ve ağ envanteri | Eski örnekler çalışır, uzak istek yapılmaz | 1/3/6 senaryolar ve 6 profil geçti, uzak istek 0 | PASS | [HTML regresyonu](FAZ-04-phase00.txt), [envanter regresyonu](FAZ-04-inventory.txt) |
| Gerçek KRC2/KRC4 üzerinde SRC/DAT derleme ve program davranışı | Kontrolör, KSS, opsiyon ve doğrulanmış dosyayla karşılaştırma | Bu bilgisayarda kontrolör ve sürüm bilgisi yok | BLOCKED, saha doğrulaması | [Sözleşme sınırı](../docs/FAZ-04-SOZLESME.md) |
| Kullanıcının masaüstü denemesi | KRL doğrulama, hata, sürüm ve geri alma gözlemi | Henüz kullanıcı gözlemi alınmadı | PENDING | Aşağıdaki deneme adımları |

`pnpm test` toplam 6 test dosyasında 20 testi geçti. Monaco ve KRL akışı gerçek Electron sürecinde test edildi. C++ çekirdeğinde KRL yorumlama bulunmaz; sembolik iz Electron ana sürecindeki sınırlı çözümleyiciden gelir. Bu testler fiziksel yörünge doğrulaması değildir.

İlk Faz 04 ekran görüntüsü Faz 05 regresyonu sırasında üzerine yazıldı. Yanlış faz başlığı taşıyan görsel Faz 04 kanıtlarından çıkarıldı; özgün Electron test kaydı korunur. Güncel KRL görünümü [Faz 05 regresyon görüntüsünde](FAZ-05-krl-regression.png) bulunur.

## Düzeltme ve tekrar testleri

İlk Monaco içe aktarım yolu kurulu paket tarafından çözümlenmedi; paket dışa aktarma yoluna geçirildi ve derleme yeniden geçti. İlk CTest denemesinde bu oturumun PATH değişkeninde MinGW çalışma DLL'leri bulunmadığından `simulated_controllers` başlatılamadı. MinGW `bin` yoluyla temiz yapının 3/3 testi geçti. Electron testinin ilk sürümünde kaydedilmemiş örnek için açılan onay penceresi kabul edilmedi; test kullanıcı eylemini temsil edecek şekilde düzeltildi ve tüm entegrasyon yeniden geçti. Bu başarısızlıklar son başarılı kanıtlarla birlikte değerlendirilmiştir.

## Kullanıcı deneyi

1. [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) dosyasını açın. Uygulamada `FAZ 04 · EN FAZLA 6 ROBOT` ve aşağıda `KRL Studio` görünmelidir.
2. Örnek `DEMO.SRC` açıkken **Doğrula ve sanal iz oluştur** düğmesine basın. Dört komut, dört DAT noktası ve son satırda `0.25 s` sanal zaman görünmelidir.
3. `DEMO.DAT` sekmesine geçin. `P_PLACE` satırını silip yeniden doğrulayın. `SRC` dosyasında ilgili satır için eksik nokta hatası görünmeli, sanal iz görünmemelidir. Satırı geri alın.
4. **Yeni sürüm kaydet** ile v1 oluşturun. `WAIT SEC 0.25` değerini `0.5` yapıp doğrulayın ve v2 kaydedin. Geçmişten v1'i seçip **Farkı göster** düğmesine basın. Değişen satır görünmelidir.
5. **Seçilen sürümü geri al** ve **Yeni sürüm kaydet** ile v3 oluşturun. Uygulamayı yeniden açıp `DEMO` belgesini seçin; v3 içeriği korunmalıdır.

Bu deneme gerçek robotla bağlantı kurmaz. Deneme sonucunuz Faz 04 kullanıcı kabul kaydını tamamlayacaktır. Sıradaki Faz 05 için [güncel uygulama planı](../docs/GUNCEL-UYGULAMA-PLANI.md) geçerlidir.
