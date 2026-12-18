# Faz 15 geliştirme raporu — arıza ve dayanıklılık

16 Aralık 2026 | Windows | Sanal gözetmen modeli

## Plan ve uygulama

[Faz 15 planı](../docs/FAZ-15-PLAN.md) ve Faz 14 kabul raporu incelendi. Faz 10 modelinin davranışı korunarak ayrı bir sanal arıza modeli eklendi. Normal çalışma ile koordinatör çökmesi, son robot bağlantı kaybı, son robot kontrolör donması ve veri bozulması senaryoları 1–6 robot için deterministik olay dizileri üretir. Arıza algısı tüm grubu iptal eder; yeniden başlatma kilidi açılmadan enjekte edilen otomatik girişim reddedilir. Arıza giderildiği varsayımı ve operatör onayı ayrı olaylardır. Açık elle yeniden başlatma seçilirse yeni hazır mesajları, bariyer ve ikinci çalışma dönemi oluşturulur.

`data_corruption` örneğinde önce sağlam mesajın SHA-256 checksum'u alınır, sonra alınan mesajın sıra numarası değiştirilir ve checksum karşılaştırması başarısız olur. Diğer arızalar sanal heartbeat/mesaj kaybı ve 20 ms örnek zaman aşımıyla modellenir. Her olay sıra numarası, monoton sanal nanosaniye, grup/koordinatör/kilit/dönem ve robot anlık görüntülerini içerir. Strict IPC yalnız ana pencere ve sabit sürüm 1 şemasını kabul eder. On üçüncü **Dayanıklılık** sekmesinde olay çizelgesi ve robot durumları görülebilir.

Bu, her çağrıda baştan üretilen bağımsız deneydir. Gerçek koordinatör süreci öldürülmez; gerçek ağ veya robot durdurulmaz. Kilit uygulamanın sonraki bağımsız isteğine kalıcı olarak taşınan saha emniyet sistemi değildir. Ayrıntılı zamanlar ve sözleşme [teknik belgede](../docs/FAZ-15-DAYANIKLILIK.md).

## Çalıştırılan komutlar

| Komut | Gözlenen sonuç | Kanıt |
|---|---|---|
| `pnpm run build` | TypeScript/Vite derlemesi geçti; büyük JS paketi uyarısı var | [Derleme](FAZ-15-build.txt) |
| `pnpm run test` | 18 dosya, 82 test geçti; Faz 15'in 14 yeni parametrik testi dahil | [Vitest](FAZ-15-vitest.txt) |
| `python -m unittest discover -s core/planning -p 'test_*.py' -v` | 17/17 planlama testi geçti | [Planlama](FAZ-15-planning-regression.txt) |
| `python -m unittest discover -s core/kinematics -p 'test_*.py' -v` | 12/12 kinematik testi geçti | [Kinematik](FAZ-15-kinematics-regression.txt) |
| `python -m unittest discover -s core/physics -p 'test_*.py' -v` | 8/8 fizik testi geçti | [Fizik](FAZ-15-physics-regression.txt) |
| `cmake -S core -B core/build-phase15-clean -G Ninja`; `cmake --build core/build-phase15-clean`; `ctest --test-dir core/build-phase15-clean --output-on-failure` | Temiz yapılandırma, 9/9 derleme, 4/4 CTest | [Yapılandırma](FAZ-15-core-config.txt), [derleme](FAZ-15-core-build.txt), [CTest](FAZ-15-ctest.txt) |
| `node desktop-integration.cjs` | Faz 15 ve önceki masaüstü regresyonları geçti | [Electron](FAZ-15-electron.txt) |
| Bağımsız Node senaryo matrisi | 1/3/6 robot × normal veya dört arıza × elle işlem seçenekleri: 39/39 beklenen son durum | [Olay izleri](FAZ-15-trial.json) |

## Değişen dosyalar

- `apps/desktop/resilience.cjs`: sürümlü sanal gözetmen, checksum, durum geçişleri ve olay kaydı.
- `apps/desktop/src/resilience.test.ts`: her arıza/elle işlem, olay sırası, kilit, sözleşme ve IPC testleri.
- `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`: izinli IPC kanalı.
- `apps/desktop/src/ResiliencePanel.tsx`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`: tek pencereye on üçüncü sekme.
- `apps/desktop/desktop-integration.cjs`: faz ve regresyon arayüz testleri ile ekran görüntüleri.
- `docs/FAZ-15-PLAN.md`, `docs/FAZ-15-DAYANIKLILIK.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/GUNCEL-UYGULAMA-PLANI.md`, `README.md`, `reports/ARAYUZ-GECIS-TEST.md`, `.gitignore`: plan, kapsam, durum ve temiz derleme yolu.
- `reports/FAZ-15-*`: test günlükleri, 39 deney izi, ekran görüntüleri ve raporlar.

## Açık konular

1. Gerçek KRC2/KRC4 kontrolör protokolü, heartbeat semantiği, PROFINET eşlemesi ve sahada bağımsız güvenlik zinciri bilinmiyor.
2. Sanal gözetmen ayrı süreç değildir; gerçek koordinatör çökmesi, durma gecikmesi veya robotların fiilen durması ölçülmedi.
3. Kilit deney içinde geçerlidir; bağımsız deneyler arasında kalıcı bir operasyonel kilit yok. Bu model gerçek emniyet interlock'u olarak kullanılamaz.
4. Vite büyük paket uyarısı derleme başarısızlığı değildir.

[Bağımsız test raporu](FAZ-15-TEST.md) ve kullanıcı masaüstü deneyi Faz 15'in son doğrulama adımıdır.
