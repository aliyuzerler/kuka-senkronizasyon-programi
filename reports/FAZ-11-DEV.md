# Faz 11 geliştirme raporu

16 Aralık 2026 | Windows | Electron 39.8.10 | Pinocchio (pixi ortamı) | GNU C++ 16.2.0

## Amaç ve karar

Faz 10'un sanal koordinasyonundan sonra, en fazla altı kaynaklı **referans** robot için PTP/LIN/CIRC örnek yolları, analitik hız/ivme/jerk üst sınırlarını ve ortak sanal süreyi hesaplamak. Gerçek KRC2/KRC4 yolu veya hareket komutu bu fazda üretilmedi. Sabit altı yol ve sınır değerleri [senaryoda](../scenarios/phase11-reference-paths.json); sözleşme, formüller ve kapsam [teknik belgede](../docs/FAZ-11-YORUNGE.md).

## Uygulama

1. [trajectory_service.py](../core/planning/trajectory_service.py) sabit modelin SHA-256 bütünlüğünü önceki kinematik servisinde doğrular. Girdiyi tam şema ve 1–6 robot sınırıyla kabul eder; PTP eklem profili, LIN düz TCP ve CIRC üç nokta yayı üretir. Ortak süre en uzun asgari süredir. İstenen kısa süre, eklem konum ihlali, uzak/çözülemeyen hedef, bozuk çember ve örneklenmiş eklem sıçraması açık hatayla reddedilir.
2. [trajectory.cjs](../apps/desktop/trajectory.cjs) yalnız sabit fixture'ı özetiyle doğrulayarak Python sürecine yollar. Masaüstü IPC'si `studio:trajectory:run:v1` yalnız ana çerçeve ve tam istek şemasına açıktır. UI'den rasgele hedef veya ağ adresi geçişi yoktur.
3. [TrajectoryPanel.tsx](../apps/desktop/src/TrajectoryPanel.tsx) dokuzuncu **Yörünge** sekmesinde 1–6 referans kolu, otomatik/1/2/3 s süre, asgari/ortak süre, ilan edilen sınır alanı ve 21 ortak örnek zamanı gösterir. 3B önizleme seçili TCP çizgisini ve seçili zamanda referans eklem iskeletini gösterir; sekme gizlenince renderer temizlenir.
4. [test_trajectory_service.py](../core/planning/test_trajectory_service.py), [trajectory.test.ts](../apps/desktop/src/trajectory.test.ts) ve [desktop-integration.cjs](../apps/desktop/desktop-integration.cjs) hesap, işlem sınırı ve gerçek Electron UI akışını sınar.

## Hesaplanan sabit örnek

Altı yolun sırası `R01 PTP`, `R02 LIN`, `R03 CIRC`, `R04 PTP`, `R05 LIN`, `R06 CIRC`. Asgari süreler sırasıyla `1.310370698`, `0.928317767`, `1.681701038`, `1.144714243`, `0.928317767`, `1.681701038 s`; ortak süre `1.681701038 s`. 21 noktanın tamamı aynı ortak zaman ızgarasını kullanır. En büyük örneklenmiş TCP konum hatası `9.624254508606182e-8 m`; en büyük ardışık örnek eklem farkı `0.02511128526304196 rad`. Bu değerler yalnız örnek senaryoya ve kaynaklı referans URDF'ye aittir. Tam hesap izi [JSON](FAZ-11-trial.json) dosyasındadır.

PTP'nin sürekli **eklem** hız/ivme/jerk sınırı hesaplanır. LIN/CIRC'nin sürekli **TCP öteleme** sınırı hesaplanır; IK yalnız örnek noktalarda çözülür. Sürekli LIN/CIRC eklem dinamiği, çarpışma ve gerçek robot takibi bu sonuçlardan çıkarılamaz.

## Çalıştırılan komutlar ve kanıt

- `pnpm test`: 14 dosya, 58 test PASS — [kayıt](FAZ-11-vitest.txt).
- `pnpm build`: TypeScript ve Vite PASS — [kayıt](FAZ-11-build.txt). Vite büyük paket uyarısı var; derleme hatası yok.
- `python -m unittest discover -s core/planning -p test_trajectory_service.py -v`: 7/7 PASS — [kayıt](FAZ-11-planning-unit.txt).
- `node desktop-integration.cjs`: faz 03–11 masaüstü akışı PASS, sayfa hatası 0 — [kayıt](FAZ-11-electron.txt).
- Temiz `cmake -S core -B core/build-phase11-clean -G Ninja`, `cmake --build core/build-phase11-clean`, `ctest --test-dir core/build-phase11-clean --output-on-failure`: 9/9 adım, 4/4 test PASS — [yapılandırma](FAZ-11-core-config.txt), [derleme](FAZ-11-core-build.txt), [CTest](FAZ-11-ctest.txt).
- Önceki kinematik 12/12 ve fizik 3/3 PASS — [kinematik](FAZ-11-kinematics-regression.txt), [fizik](FAZ-11-physics-regression.txt).

İlk taslakta Python test dosyasında eksik kapama köşeli parantezi ve fixture SHA yazım hatası vardı; düzeltilip ilgili testler ve tam masaüstü akışı yeniden çalıştırıldı. Son kayıtlar geçen sürüme aittir.

## Değişen dosyalar

`core/planning/trajectory_service.py`, `core/planning/test_trajectory_service.py`, `scenarios/phase11-reference-paths.json`, `apps/desktop/trajectory.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/TrajectoryPanel.tsx`, `apps/desktop/src/trajectory.test.ts`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/desktop-integration.cjs`, `.gitignore`, `README.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/FAZ-11-YORUNGE.md`, `reports/ARAYUZ-GECIS-TEST.md` ve Faz 11 kanıt/rapor dosyaları.

## Açık sorunlar

- Saha robotlarının kesin mekanik modeli, KSS sürümü, opsiyonları, belgeli TCP uygulama protokolü ve PROFINET rolü doğrulanmadı. IP/port envanteri robot servisiyle uygulama düzeyinde bağlantı kurmaz.
- Örnek yollar Faz 10 bariyeriyle veya gerçek robot kontrolörüyle çalıştırılmıyor. Kaynaklı URDF görselleştirmesi robot dinamiği/çarpışması değildir.
- LIN/CIRC için örnekler arası IK ve sürekli eklem sınırları, TCP yönelim dinamiği, hücre çarpışması, tork, takip hatası ve fiziksel eşzaman ölçümü yok.
- Kullanıcının masaüstü gözlemi bekleniyor; ayrıntılı deneme [test raporunda](FAZ-11-TEST.md).
