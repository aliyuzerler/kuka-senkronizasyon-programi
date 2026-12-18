# Faz 01 ayrıntılı test raporu

14 Aralık 2026 | Windows | Node 24.24.0 | Electron 39.8.10 | CMake 4.4.4 | GNU C++ 16.2.0

**Faz kararı** — Temel mimari testleri PASS. Kullanıcı Faz 01 penceresini görüp ardından Faz 02'ye geçilmesini istedi. Faz 01, sonraki faza geçiş için kabul edildi. Kullanıcının üç kart hakkındaki gözlemi bildirilmedi. Bu karar robot senkronizasyonu veya fizik doğrulaması değildir.

| Kimlik ve girdi | Beklenen | Gözlenen sonuç | Durum | Kanıt |
|---|---|---|---|---|
| 01 Yeni geçici dizine kaynak ve kilit dosyasını kopyala, `pnpm install --frozen-lockfile` | Bağımlılıklar çözülür, kilit korunur | 165 paket depodan kuruldu, 0 indirme, çıkış kodu 0 | PASS | [Temiz kurulum](FAZ-01-clean-install.txt) |
| 02 `pnpm run build` | TypeScript kontrolü ve Vite üretim derlemesi | 28 modül işlendi, hata yok | PASS | [Arayüz derleme](FAZ-01-build.txt) |
| 03 `pnpm run test` | Yetkili ana çerçeve kabul, yabancı/alt çerçeve, ek argüman ve farklı URL ret, SQLite v1 açılış ve sürüm 2 ret | 2 test dosyası, 5 test geçti | PASS | [Birim testleri](FAZ-01-unit.txt) |
| 04 `cmake -S core -B core/build-ninja -G Ninja` | C++20 proje yapılandırılır | GNU 16.2.0 algılandı, yapılandırma geçti | PASS | [CMake yapılandırma](FAZ-01-cmake-ninja-config.txt) |
| 05 `cmake --build core/build-ninja` | Çekirdek ikilisi oluşur | `mrs_core.exe` oluştu | PASS | [C++ derleme](FAZ-01-cmake-ninja-build.txt) |
| 06 CTest sağlık girdisi `{"schemaVersion":1,"command":"health"}` | Sürüm 1, ready, simulation ve kod 0 | Çıktı birebir eşleşti | PASS | [CTest](FAZ-01-ctest.txt) |
| 07 CTest desteklenmeyen `move` girdisi | `unsupported_request`, kod 3 | Çıktı ve kod birebir eşleşti | PASS | [CTest](FAZ-01-ctest.txt) |
| 08 Electron açılışı, durum sorgusu | Arayüz görünür, C++ ve SQLite ready, simulation | İki bileşen de ready, schemaVersion 1 | PASS | [Electron entegrasyon](FAZ-01-electron.txt) |
| 09 Electron penceresini çevrimdışı yap ve yeniden yükle | Yerel dosya açılır, iki bileşen yanıt verir | İki bileşen ready | PASS | [Electron entegrasyon](FAZ-01-electron.txt) |
| 10 Arayüzde `window.require` ve köprü yöntemlerini incele | Node API erişilemez, yalnızca `getStatus` var | `require` undefined, anahtar listesi `getStatus` | PASS | [Electron entegrasyon](FAZ-01-electron.txt) |
| 11 Faz 00 regresyonu, 6/12/24 kart ve envanter | Önceki sonuçlar değişmez | Yeniden çalıştırmada tüm kontroller geçti | PASS | [Yeniden test kaydı](FAZ-00-retest.txt) |

İlk CMake denemesi `MinGW Makefiles` ile Türkçe klasör adını yanlış işledi ve derleme başarısız oldu. Girdi, hata ve kanıt [ilk yapılandırma](FAZ-01-cmake-config.txt) ile [ilk derleme](FAZ-01-cmake-build.txt) dosyalarında tutuldu. Aynı kaynak Ninja ile yeniden yapılandırılıp derlendi. Bu nedenle `MinGW Makefiles` bu klasörde önerilmez.

**Test sınırı:** Çekirdekte yalnızca sağlık sorgusu vardır. Robot sayısı, yörünge, geometri, fizik, yük ve zaman farkı bu fazda ölçülmedi. Testler gerçek KRC2/KRC4 sürüm desteğini kanıtlamaz. Gerçek sistem bilgileri Faz 00 raporunda BLOCKED kalır.

## Birlikte deneme

Bu bölüm Faz 01 teslim anındaki ekranı anlatır. `BASLAT-FAZ-01.cmd` artık güncel Faz 02 uygulamasını açar. Faz 01 test sonuçları yukarıdaki kanıt dosyalarında korunur.

1. `BASLAT-FAZ-01.cmd` dosyasını açın.
2. Üç kartın `Simülasyon`, `Hazır` ve `Hazır` gösterdiğini kontrol edin.
3. İnternet bağlantısı olmadan pencereyi kapatıp yeniden açın. C++ ve SQLite yine `Hazır` olmalıdır.
4. Uygulama açılmazsa görülen hata mesajını ve çalıştırdığınız dosyanın konumunu kaydedin.

Bu deneme yalnızca yerel mimarinin çalışmasını gösterir. Hareket deneyi Faz 01'in parçası değildir.
