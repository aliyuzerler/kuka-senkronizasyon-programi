# Faz 02 geliştirme raporu

14 Aralık 2026. Kullanıcı Faz 01 penceresini gördükten sonra Faz 02'ye geçilmesini istedi. Faz 01'in yerel mimari testleri önceki raporda PASS idi. Kullanıcının kartlara ilişkin ayrı gözlemi bildirilmedi.

## Uygulama

`core/sim/virtual_controller.hpp` ortak `IRobotAdapter` sözleşmesini, robot profilini, durum ve veri kalitesini tanımlar. `core/sim/virtual_controller.cpp` yalnızca çevrimdışı `SimRobotAdapter` ve açık adımlı `VirtualClock` uygulamasını içerir. `core/scenario.cpp` üç sabit deney akışını yürütür. `core/main.cpp` sürümlü JSON isteğini doğrular. Hareket komutu uygulanmadı.

Masaüstü arayüzüne 6, 12 ve 24 robot seçimi, normal/bağlantı kopması/eski veri senaryoları ve kayıtlı adımlar arasında gezinme eklendi. Electron ana süreçte `studio:scenario:v1` kanalı yalnızca izin verilen sayıları ve arıza adlarını kabul eder. KSS sürümü, robot modeli ve yetenekler bilinmiyor olarak aktarılır. `BASLAT-STUDIO.cmd` güncel uygulamayı açar. Ayrıntılı veri sözleşmesi [FAZ-02-SOZLESME.md](../docs/FAZ-02-SOZLESME.md) dosyasındadır.

JSON ayrıştırması için [nlohmann/json](https://github.com/nlohmann/json) v3.12.0 tek başlık dosyası ve MIT lisansı `core/third_party/nlohmann/` altına sabitlendi. `json.hpp` SHA-256 değeri `AAF127C04CB31C406E5B04A63F1AE89369FCCDE6D8FA7CDDA1ED4F32DFC5DE63`. Başlık resmi v3.12.0 etiketinden indirildi.

## Varsayımlar ve sınırlar

Profiller R01–R24 kimlikleriyle oluşturulur. KRC4 ve KRC2 etiketleri sırayla atanır. Bu dağılım yalnızca örnek veri içindir. Telemetri eskime eşiği 500 ms seçildi. Bu, üretici değeri veya saha kabul sınırı değildir. Deneyler her istek için yeni sanal filo kurar. Ekran tamamlanmış durum kayıtlarını gösterir. Uzun ömürlü kontrolör oturumu, eklem hareketi, TCP, KUKA firmware davranışı ve fizik motoru yoktur.

## Derleme ve test

`cmake -S core -B core/build-phase02-clean -G Ninja`, `cmake --build core/build-phase02-clean` ve `ctest --test-dir core/build-phase02-clean --output-on-failure` temiz C++ derlemesinde başarılı oldu. Aynı ikiliye karşı `node core/tests/protocol.test.cjs` çalıştırıldı. `apps/desktop` içinde `pnpm run build`, `pnpm run test` ve Electron Playwright entegrasyonu geçti. Sonuçların tamamı [test raporunda](FAZ-02-TEST.md) bulunur.

## Değişen dosyalar

`core/main.cpp`, `core/CMakeLists.txt`, `core/scenario.hpp`, `core/scenario.cpp`, `core/sim/virtual_controller.hpp`, `core/sim/virtual_controller.cpp`, `core/tests/sim_tests.cpp`, `core/tests/protocol.test.cjs`, `core/third_party/nlohmann/*`, `apps/desktop/main.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/ipc.test.ts`, `apps/desktop/desktop-integration.cjs`, `scenarios/phase02-*.json`, `README.md`, `BASLAT-STUDIO.cmd`, `BASLAT-FAZ-01.cmd`, `docs/FAZ-02-SOZLESME.md` ve `reports/FAZ-02-*`. Faz 01 kabul kaydı da güncellendi.

## Açık konular

Kontrolör sürüm bilgileri ve gerçek KRC2/KRC4 davranışları için üretici veya kurulu sistem kanıtı yoktur. Bu sürüm yalnızca durum makinesi ve veri kalitesi örneğidir. Faz 03 çoklu sanal pendant ekranlarını, sonraki fazlar kinematik ile fizik modelini ele alır.
