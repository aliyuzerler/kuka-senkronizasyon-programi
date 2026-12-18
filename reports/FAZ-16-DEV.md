# Faz 16 geliştirme raporu — ölçek ve performans

16 Aralık 2026 | Windows x64 | Intel Core i7-10750H, 12 mantıksal CPU | Node v24.24.0 | MuJoCo 3.6.0

## Plan ve uygulama

[Faz 16 planı](../docs/FAZ-16-PLAN.md) ve Faz 15 raporu incelendi. Kullanıcının **en fazla altı robot** sınırı korundu. Uygulamaya on dördüncü **Performans** sekmesi eklendi; yalnız 1/3/6 robot seçilebiliyor. Node ana süreçte Faz 10 normal bariyer ve Faz 15 sanal bağlantı kaybı hesaplamalarının 50 tekrarlık örnekleri CPU zamanı, duvar süresi ve RSS/JS heap ile ölçülüyor. Renderer içinden 100 Electron IPC + sanal koordinasyon turu ayrı zamanlanıyor. Ayrı Python/MuJoCo süreci Faz 13 altı pad örneğinin 1000 fizik adımını ölçüyor. Yanıt şeması sürüm 1 ve strict IPC sınırı kullanılıyor.

İstemlerdeki 12/24 eşdeğer yük yalnız **2/4 bağımsız altı robot oturumu** olarak çevrimdışı çalıştırıldı. Tek 12/24 robot hücresi veya uygulama robot sınırı genişletilmedi. Her yük beş kez tekrarlandı. Altı robotluk tek oturum ayrıca 60,096 s süreli çalıştırıldı; RSS artışını incelemek için ayrı 60 s çöp toplama tanısı yapıldı. Yöntem, yüzdelik tanımı, veri kaynakları ve kapsam [teknik sözleşmede](../docs/FAZ-16-PERFORMANS.md).

## Çalıştırılan komutlar

| Komut | Gözlenen sonuç | Kanıt |
|---|---|---|
| `pnpm run build` | TypeScript/Vite geçti; büyük JS paketi uyarısı | [Derleme](FAZ-16-build.txt) |
| `pnpm run test` | 19 dosya, 91 test geçti | [Vitest](FAZ-16-vitest.txt) |
| `python -m unittest discover -s core/planning -p 'test_*.py' -v` | 17/17 geçti | [Planlama](FAZ-16-planning-regression.txt) |
| `python -m unittest discover -s core/kinematics -p 'test_*.py' -v` | 12/12 geçti | [Kinematik](FAZ-16-kinematics-regression.txt) |
| `python -m unittest discover -s core/physics -p 'test_*.py' -v` | 11/11 geçti; 3 yeni adım ölçümü testi dahil | [Fizik](FAZ-16-physics-unit.txt) |
| `cmake -S core -B core/build-phase16-clean -G Ninja`; `cmake --build core/build-phase16-clean`; `ctest --test-dir core/build-phase16-clean --output-on-failure` | Temiz yapılandırma, 9/9 derleme, 4/4 CTest | [Yapılandırma](FAZ-16-core-config.txt), [derleme](FAZ-16-core-build.txt), [CTest](FAZ-16-ctest.txt) |
| `node desktop-integration.cjs` | Faz 16 ve önceki masaüstü regresyonları geçti; gerçek renderer IPC ham örnekleri kaydedildi | [Electron](FAZ-16-electron.txt), [IPC verisi](FAZ-16-ipc-raw.json) |
| `node phase16-benchmark.cjs 60` | Beşer tekrarlı 1/3/6 ve 2×6/4×6 oturum ölçümü; 60,096 s süreli çalışma | [Çalıştırma](FAZ-16-benchmark-run.txt), [ham veri](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json) |
| `node --expose-gc` ile 60 s aynı iş yükü ve 10 s aralıklı tanı | Çöp toplama sonrası JS heap yaklaşık sabit; RSS artışı devam etti | [Tanı çıktısı](FAZ-16-memory-diagnostic.txt), [tanı verisi](FAZ-16-memory-diagnostic.json) |

## Değişen dosyalar

- `apps/desktop/performance.cjs`, `apps/desktop/phase16-benchmark.cjs`: ana süreç ölçümü, oturum replikaları, süreli çalışma ve ham veri kaydı.
- `core/physics/step_benchmark.py`: sabit MuJoCo altı pad fixture'ının adım, CPU ve süreç RSS ölçümü.
- `apps/desktop/src/performance.test.ts`, `core/physics/test_step_benchmark.py`: yüzdelik, sınır, fizik ve IPC testleri.
- `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`: izinli sürümlü ölçüm kanalı.
- `apps/desktop/src/PerformancePanel.tsx`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`: sekmeli 1/3/6 ölçüm arayüzü.
- `apps/desktop/desktop-integration.cjs`: gerçek renderer IPC örnekleri ve uçtan uca arayüz testi.
- `docs/FAZ-16-PLAN.md`, `docs/FAZ-16-PERFORMANS.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/TEST-STRATEJISI.md`, `docs/GUNCEL-UYGULAMA-PLANI.md`, `README.md`, `reports/ARAYUZ-GECIS-TEST.md`, `.gitignore`: sözleşme ve güncel kapsam.
- `reports/FAZ-16-*`: ayrıntılı test ve ölçüm kanıtları.

## Açık konular

1. 60 s süreli çalışmada Node süreç RSS'i 58,19→112,36 MiB yükseldi. Ayrı tanıda çöp toplama sonrası JS heap 4,85→5,10 MiB kaldı; RSS artışının kesin nedeni ve saatler/günler boyunca eğilimi bilinmiyor. Bellek sızıntısı yok iddiası kurulmadı.
2. Kısa CPU örneklerinde Windows süreç CPU zamanının çözünürlüğü kabadır; CPU süresi duvar süresinden büyük görünebilir. Ölçümün kendisi kaydedildi, kullanım yüzdesi veya gerçek zaman garantisi çıkarılmadı.
3. Fizik benchmark'ı hareketli robot gövdesi değil Faz 13'ün altı pad parça fixture'ıdır. 2/4 replikalar fiziksel 12/24 robot hücresi değildir.
4. Gerçek KRC2/KRC4, PROFINET/TCP uygulama protokolü, saha IPC zinciri ve fiziksel senkron performansı ölçülmedi. Vite büyük paket uyarısı ayrıca sürüyor.

[Bağımsız test raporu](FAZ-16-TEST.md) her kabul gözlemini ve kullanıcı denemesini listeler.
