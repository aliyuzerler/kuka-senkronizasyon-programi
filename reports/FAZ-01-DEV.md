# Faz 01 geliştirme raporu

14 Aralık 2026. Ön koşul olan Faz 00 kullanıcı isteğiyle kabul edildi. KRC2/KRC4 sürüm uyumluluğu halen bilinmiyor ve Faz 00 raporunda BLOCKED olarak kayıtlı.

## Plan ve kapsam

Electron/React/TypeScript masaüstü kabuğu, daraltılmış IPC, C++20 süreç çekirdeği ve sürümlü SQLite metadata dosyası oluşturuldu. Faz 01 sağlık sorgusu dışında çekirdekte robot hareketi veya koordinasyon algoritması bulunmaz. Faz 02 sanal kontrolörleri ekleyecektir. Arayüz protokolü [FAZ-01-SOZLESME.md](../docs/FAZ-01-SOZLESME.md) dosyasındadır.

## Uygulama

- `apps/desktop/` React ve TypeScript arayüzü, Vite derlemesi, Electron ana süreç ve ön yükleme katmanı.
- `apps/desktop/ipc.cjs` yalnızca ana pencere, ana çerçeve, beklenen dosya URL'si ve sıfır argümanı kabul eder. Arayüzün erişebildiği tek yöntem `getStatus()` olur.
- Electron penceresi `contextIsolation` ve `sandbox` ile açılır. Bu seçim [Electron güvenlik rehberindeki](https://www.electronjs.org/docs/latest/tutorial/security) önerilere dayanır.
- `apps/desktop/metadata.cjs` sql.js ile bir SQLite dosyası yaratır veya açar. `schemaVersion=1` doğrulanır.
- `core/` C++20 sağlık komutuna yanıt verir, diğer istekleri hata koduyla reddeder. CMake ve CTest içerir.
- `BASLAT-FAZ-01.cmd` yerel geliştirme derlemesini başlatır. Derlenmiş uygulama bu bilgisayarda test edildi.
- `scenarios/phase01-health.json` sağlık senaryosunun beklenen yanıtını tanımlar.

## Bağımlılıklar ve komutlar

Node 24.24.0, pnpm 11.25.0, Electron 39.8.10, React 19.3.1, TypeScript 5.9.3, Vite 7.3.8, Vitest 4.1.12, sql.js 1.17.0, CMake 4.4.4 ve GNU C++ 16.2.0 kullanıldı. Paket sürümleri `apps/desktop/pnpm-lock.yaml` içinde kilitlendi. CMake ve derleyici bu geliştirme bilgisayarına kullanıcı kapsamıyla kuruldu.

Kurulum `pnpm install --frozen-lockfile`, arayüz `pnpm run build`, birim testleri `pnpm run test`, C++ derleme `cmake -S core -B core/build-ninja -G Ninja` ile `cmake --build core/build-ninja`, C++ testleri `ctest --test-dir core/build-ninja --output-on-failure` komutlarıyla yapıldı. Electron uygulaması Playwright ile başlatılıp çevrimdışı yeniden yüklendi. Sonuçlar [test raporunda](FAZ-01-TEST.md) ve `FAZ-01-*.txt` kanıt dosyalarında bulunur.

İlk `MinGW Makefiles` denemesi çalışma klasöründeki Türkçe `İ` karakterini yanlış kodlayarak `main.cpp` dosyasını bulamadı. Aynı kaynak `Ninja` üreteciyle temiz dizinde derlendi. C++ ikilisi ayrıca statik bağlandı, böylece Electron üzerinden çalıştırılırken derleyicinin çalışma zamanı DLL'lerini aramıyor. Başarısız ilk denemenin `core/build` klasörü uygulama tarafından kullanılmaz ve Git tarafından yok sayılır.

## Değişen dosyalar

`apps/desktop/package.json`, `apps/desktop/pnpm-lock.yaml`, `apps/desktop/pnpm-workspace.yaml`, `apps/desktop/tsconfig.json`, `apps/desktop/vite.config.ts`, `apps/desktop/index.html`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/metadata.cjs`, `apps/desktop/src/*`, `apps/desktop/desktop-integration.cjs`, `apps/desktop/.gitignore`, `core/CMakeLists.txt`, `core/main.cpp`, `core/test.cmake`, `core/tests/*`, `core/.gitignore`, `scenarios/phase01-health.json`, `BASLAT-FAZ-01.cmd`, `README.md`, `docs/FAZ-01-SOZLESME.md` ve `reports/FAZ-01-*`.

## Açık konular

Gerçekçi robot modeli, sanal kontrolör davranışı, IPC üzerinden hareket durumu, çoklu robot koordinasyonu ve fizik simülasyonu henüz yoktur. Faz 01 sağlık yanıtı bunları doğrulamaz. Elektron paketleyicisi ve genel dağıtım Faz 19 kapsamındadır. Yerel başlatıcı kurulu bağımlılıklara ve derlenmiş dosyalara dayanır.
