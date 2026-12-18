# Faz 02 ayrıntılı test raporu

14 Aralık 2026 | Windows | Node 24.24.0 | Electron 39.8.10 | CMake 4.4.4 | GNU C++ 16.2.0 | nlohmann/json 3.12.0

**Faz kararı** — Sanal kontrolör kapsamındaki otomatik testler PASS. Kullanıcının uygulama deneyi ve faz kabulü bekleniyor. Gerçek KRC2/KRC4 uyumluluğu ve robot hareket doğruluğu bu testlerin kapsamına girmedi.

**Sonraki kapsam değişikliği** — Kullanıcı Faz 03 çalışması sırasında sistemi en fazla 6 robotla sınırlandırdı. Aşağıdaki 12 ve 24 robot sonuçları testin yapıldığı andaki tarihsel kayıttır. Güncel uygulama 7 veya daha fazla robotu reddeder. Güncel testler Faz 03 raporundadır.

Kullanıcı Faz 02 şartları sağlanırsa Faz 03'e geçilmesini istedi. Sanal adaptör, sanal saat, durum makinesi, bağlantı kaybı, eski veri ve desteklenmeyen komut testleri geçtiği için Faz 03'e geçildi. Güncel altı robot sınırı ile tekrar testlerin sonucu [Faz 03 raporundadır](FAZ-03-TEST.md). Gerçek PROFINET veya KUKA TCP servis uyumluluğu bu kabulün içinde değildir.

| Kimlik ve girdi | Beklenen | Gözlenen sonuç | Durum | Kanıt |
|---|---|---|---|---|
| 01 Boş `build-phase02-clean` dizininde CMake yapılandırma ve derleme | C++20 ikilisi ile test ikilisi oluşur | İki ikili oluştu, derleme kodu 0 | PASS | [Yapılandırma](FAZ-02-clean-config.txt), [derleme](FAZ-02-clean-build.txt) |
| 02 CTest sağlık ve desteklenmeyen komut | Sağlık yanıtı hazır, `move` reddedilir | İki sözleşme testi geçti | PASS | [Temiz CTest](FAZ-02-clean-ctest.txt) |
| 03 CTest sanal saat | Saat 0'dan 100.000.000 ns'ye çıkar, negatif ve taşan adım reddedilir | İki geçersiz adım reddedildi, saat beklenen değerde | PASS | [C++ test kaynağı](../core/tests/sim_tests.cpp), [CTest](FAZ-02-clean-ctest.txt) |
| 04 CTest durum makinesi | Bağlantısızken başlatma ve hazırlama reddedilir; doğru sıra kabul edilir | Geçersiz ve geçerli geçişler beklendiği gibi | PASS | [C++ test kaynağı](../core/tests/sim_tests.cpp), [CTest](FAZ-02-clean-ctest.txt) |
| 05 CTest bağlantı kopması ve geri bağlanma | Kalite `disconnected`, geri bağlanma `idle`; eski saatle bağlanma reddedilir | Üç koşul sağlandı | PASS | [C++ test kaynağı](../core/tests/sim_tests.cpp), [CTest](FAZ-02-clean-ctest.txt) |
| 06 CTest eski veri sınırı | 499.999.999 ns yaşta güncel, 500.000.000 ns yaşta eski veri | Sınırda kalite değişti | PASS | [C++ test kaynağı](../core/tests/sim_tests.cpp), [CTest](FAZ-02-clean-ctest.txt) |
| 07 JSON örneği, 6 robot normal | 6 benzersiz profil, 1.100.000.000 ns son saat, hepsi `completed` | İki çalıştırmanın JSON metni aynı, tüm alanlar beklenen | PASS | [Örnek](../scenarios/phase02-six.json), [doğrudan protokol testi](FAZ-02-clean-protocol.txt) |
| 08 JSON örneği, 12 robot bağlantı kaybı | R12 `disconnected`, diğerleri `running` | Son robotta bağlantı yok, diğerleri çalışıyor | PASS | [Örnek](../scenarios/phase02-twelve.json), [C++ testleri](FAZ-02-clean-ctest.txt) |
| 09 JSON örneği, 24 robot eski veri | R24 `stale`, sıra numarası artmaz, diğerleri `good` | R24 eski veri, önceki sıra numarası korundu | PASS | [Örnek](../scenarios/phase02-twentyfour.json), [C++ testleri](FAZ-02-clean-ctest.txt), [ekran](FAZ-02-stale-screen.png) |
| 10 Bozuk JSON, bilinmeyen komut, sürüm 2, 25 robot, bilinmeyen arıza, ek alan, 5000 bayt | Her biri hata kodu 3 ve `unsupported_request` | Yedi girdinin tamamı reddedildi | PASS | [Protokol testi](FAZ-02-clean-protocol.txt), [test kaynağı](../core/tests/protocol.test.cjs) |
| 11 Profil alanları | KSS/model boş, dört yetenek `null`, kaynak `simulation` | 6/12/24 yanıtlarında doğrulandı | PASS | [Protokol testi](FAZ-02-clean-protocol.txt) |
| 12 TypeScript ve arayüz derlemesi | Tip denetimi ile üretim derlemesi geçer | 28 modül işlendi, hata yok | PASS | [Arayüz derleme](FAZ-02-desktop-build.txt) |
| 13 IPC sınırı | Ana çerçeve ve izinli sayı/arıza kabul, yabancı gönderen, ek alan ve parametre reddi | 6 Vitest testi geçti; önceki SQLite ve durum testleri de geçti | PASS | [Birim testleri](FAZ-02-unit.txt) |
| 14 Electron içinde 6/12/24 × normal/kopma/eski veri | Her ölçekte robot sayısı ve son kalite doğru | Dokuz senaryo beklendiği gibi, aynı senaryo tekrarında JSON eşit | PASS | [Electron entegrasyon](FAZ-02-electron.txt) |
| 15 Ekran 24 robot, eski veri | 24 kart, yalnızca R24 uyarı rengi | 24 kart ve tek `stale` kart görüldü | PASS | [Electron entegrasyon](FAZ-02-electron.txt), [tam ekran kaydı](FAZ-02-stale-screen.png) |
| 16 Çevrimdışı yeniden yükleme | Yerel ekran, SQLite ve C++ yanıt verir | İki bileşen yine hazır | PASS | [Electron entegrasyon](FAZ-02-electron.txt) |
| 17 Faz 00 regresyonu | Şematik kart ve envanter testleri değişmez | 6/12/24, duraklatma ve envanter testleri geçti | PASS | [Regresyon kaydı](FAZ-02-phase00-regression.txt) |

`FAZ-02-clean-protocol.txt` aynı temiz derlenmiş çekirdeğe karşı ikinci bir süreçten çalıştırıldı. Bu deneyin sabit JSON çıktısı, aynı girdinin deterministik işlendiğini gösterir. 500 ms eskime eşiği ve 100 ms ile 1,1 s adımları örnek senaryo değerleridir. Üretici zamanlaması veya gerçek senkronizasyon başarımı ölçülmedi.

## Kullanıcının denemesi

1. `BASLAT-STUDIO.cmd` dosyasını açın. Başlık `FAZ 02 · SANAL KONTROLÖRLER` olmalı.
2. 6 robot ve `Normal` ile çalıştırın. Son adımda bütün kartlar `Tamamlandı` ve `Güncel` olmalı.
3. 12 robot ve `Son robotun bağlantısı kopar` seçin. Son adımda R12 `Bağlantı yok` olmalı. Diğerleri `Çalışıyor` kalmalı.
4. 24 robot ve `Son robotun verisi eskir` seçin. Son adımda R24 `Eski veri`, sıra numarası 2 olmalı. Diğerleri sıra numarası 3 ve `Güncel` olmalı.
5. `Deney adımı` menüsünden önceki kayıtları inceleyin. Seçilen adımların sanal saatleri sırasıyla 0, 0,1 ve 1,1 saniye aralıklarında görünmeli.

Bu kullanıcı deneyi henüz kullanıcı tarafından doğrulanmadı. Deney sonucu geldikten sonra faz kabul kararı güncellenecek.
