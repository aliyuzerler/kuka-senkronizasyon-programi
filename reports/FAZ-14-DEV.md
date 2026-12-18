# Faz 14 geliştirme raporu — çarpışma analizi

16 Aralık 2026 | Windows | Referans simülasyon

## Plan ve gerçekleşen kapsam

Faz 13 test raporu ve Faz 14 geliştirme/test istemleri incelendi. Önce sabit URDF, hücre yerleşimi ve Faz 11 yolu hash ile sabitlendi. İki/altı robotun referans eklem örnekleri Pinocchio ile dünya çerçevesine taşındı. Yedi bağlantı kapsülü, çevreleyen parça küresi ve örnek hücre küresi için robot–robot, robot–parça ve robot–hücre taraması eklendi. Eklem örnekleri arasında tanımlı doğrusal geçiş için hareket üst sınırı hesaplanıp alt açıklık sıfır veya daha küçükse plan reddedildi. Sonuç Electron IPC ve on ikinci **Çarpışma** sekmesine bağlandı. Donanım hareketi veya yazma yolu eklenmedi.

## Arayüz ve yöntem

Sürüm 1 istek şeması `command=check_reference_collision`, `robotCount=2|6`, `scenario=clear|robot_robot|robot_part|robot_cell` alanlarını kabul eder. Ek alanlar ve ana pencere dışındaki IPC çerçeveleri reddedilir. Sonuç `source=illustrative_capsule_sweep`, `mode=reference_simulation`, üç kaynak SHA-256'sı, 20'ye kadar taranmış aralık, ilk ret türü/varlıkları, `sample_overlap` veya `swept_possible` sınıfı, nanosaniye zaman ve 3B önizleme noktalarını taşır. Yöntem ve kapsam sınırları [teknik sözleşmede](../docs/FAZ-14-CARPISMA.md).

Kapsül yarıçapı 25 mm, parça sınır küresi 150 mm, hücre küresi 100 mm örnek parametrelerdir. `reach_upper_bound() × Σ|Δq|` hareket sınırı, *yalnız tanımlı parça parça doğrusal eklem enterpolasyonu* için kullanılır. Bu model gerçek robot çarpışma mesh'i, takım veya dinamik parça taşıma değildir. Ret `swept_possible` ise gerçek örtüşme kesinleşmemiş olabilir; kabul yalnız tanımlı geometriyi kapsar.

## Geliştirme sırasında çalıştırılan komutlar

| Komut | Gözlenen sonuç | Kanıt |
|---|---|---|
| `pnpm run build` | TypeScript ve Vite derlemesi geçti; büyük paket uyarısı var | [Derleme](FAZ-14-build.txt) |
| `pnpm run test` | 17 test dosyası, 68 test geçti | [Vitest](FAZ-14-vitest.txt) |
| `python -m unittest discover -s core/planning -p 'test_*.py' -v` (pixi Python) | 17 test geçti; 6'sı Faz 14 | [Planlama](FAZ-14-planning-unit.txt) |
| `python -m unittest discover -s core/kinematics -p 'test_*.py' -v` | 12 test geçti | [Kinematik](FAZ-14-kinematics-regression.txt) |
| `python -m unittest discover -s core/physics -p 'test_*.py' -v` | 8 test geçti | [Fizik](FAZ-14-physics-regression.txt) |
| `cmake -S core -B core/build-phase14-clean -G Ninja`; `cmake --build core/build-phase14-clean`; `ctest --test-dir core/build-phase14-clean --output-on-failure` | Temiz yapılandırma, 9/9 derleme, 4/4 CTest | [Yapılandırma](FAZ-14-core-config.txt), [derleme](FAZ-14-core-build.txt), [CTest](FAZ-14-ctest.txt) |
| `node desktop-integration.cjs` | Faz 14 ve önceki masaüstü regresyonları geçti | [Electron](FAZ-14-electron.txt) |

## Değişen dosyalar

- `core/planning/collision_service.py`, `core/planning/test_collision_service.py`: geometri, konservatif aralık taraması ve birim testleri.
- `apps/desktop/collision.cjs`, `apps/desktop/src/collision.test.ts`: süreç/IPC sınırı ve testleri.
- `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`: izinli kanalın kaydı.
- `apps/desktop/src/CollisionPanel.tsx`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`: on ikinci sekme ve 3B görselleştirme.
- `apps/desktop/desktop-integration.cjs`: uçtan uca senaryolar ve ekran görüntüleri.
- `docs/FAZ-14-CARPISMA.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/GUNCEL-UYGULAMA-PLANI.md`, `README.md`, `reports/ARAYUZ-GECIS-TEST.md`, `.gitignore`: sözleşme, durum ve temiz derleme yolu.
- `reports/FAZ-14-*`: otomatik test kanıtları, bağımsız sekiz deneme özeti ve ayrıntılı rapor.

## Açık konular

1. KRC2/KRC4 gerçek kol/takım mesh'i, kalibrasyon, eklem telemetrisi, servis protokolü ve hücre ölçüsü henüz mevcut değil; saha çarpışma doğrulaması yapılamadı.
2. Faz 11'in LIN/CIRC TCP noktaları arasındaki gerçek kontrolör yolu ile bu fazın eklem doğrusal enterpolasyonu eşdeğer kabul edilemez.
3. Taşınan parça statik küredir; Faz 13 temas fiziği ve robot hareketi bu taramada birleşik değil. Kendi kendine çarpışma, kablo ve fikstür kapsanmıyor.
4. Vite büyük paket uyarısı var; derleme başarısızlığı değil.

Sonraki adım [bağımsız Faz 14 test raporu](FAZ-14-TEST.md) ve kullanıcının masaüstü denemesidir.
