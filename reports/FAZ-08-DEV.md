# Faz 08 geliştirme raporu

15 Aralık 2026 — Three.js referans sahnesi ve ayrı MuJoCo fizik örneği.

## Başlangıç ve plan

[Faz 07 kabul raporu](FAZ-07-TEST.md) incelendi. Kaynaklı KR 6 R900 sixx URDF için yazılım kinematiği geçmişti; gerçek R01–R06 mekanik veri ve kullanıcı deneyi bekliyordu. Faz 08 girdisindeki 24 robot görsel testi, kullanıcının sonradan belirlediği **en fazla 6 robot** sınırı nedeniyle güncel kabul testi değildir. 1/3/6 sahne denemesi ve 7/24 reddi kullanılacaktır.

1. Kaynak URDF'den Pinocchio ile eklem merkezleri ve `tool0` konumunu hesapla. Bazların yalnız [örnek yerleşim](../scenarios/phase08-reference-cell.json) dosyasından geldiğini göster.
2. Three.js ile Z yukarı, metre ölçekli 1–6 renkli iskelet, baz etiketi, TCP işareti, örnek zemin ve parça çiz.
3. MuJoCo'yu Electron ana sürecinden başlatılan ayrı Python sürecinde, yalnız [sabit düşen kutu modeli](../models/fixtures/phase08-drop.xml) için çalıştır. Görsel kare sayacı ve fizik zamanı ayrı tut.
4. Sürümlü, izin listeli süreç/IPC sözleşmesini, örnek girdileri ve otomatik testleri ekle; gerçek robot verisi veya hareket komutu üretme.

## Uygulama

- [Pinocchio hizmetine](../core/kinematics/reference_service.py) `scene` komutu eklendi. URDF ve yerleşim SHA-256 ile sabit. 1–6 kol için 8 zincir noktası, eklem girdisi ve dünya TCP konumu üretiyor.
- [MuJoCo alt süreci](../core/physics/drop_fixture.py), sabit MJCF karmasını doğrulayıp 10 ms adımlı 0–3 saniyelik örnek fizik izini veriyor. 200 adımlı örnek 2 saniyedir. Parça kütlesi 1 kg, kenarı 0.1 m, başlangıç Z=1 m; yalnız deney girdileridir.
- [Three.js paneli](../apps/desktop/src/DigitalTwinPanel.tsx) metre ölçekli 4 × 4 m örnek görüntü zemini, altı referans kol iskeleti, `tool0` işaretleri ve MuJoCo parçasını gösteriyor. Görüntü `requestAnimationFrame` ile çizilir; fizik örneği ayrı seçilip oynatılır.
- [Sabit referans eklem izi](../scenarios/phase08-reference-joint-trace.json) üç örnekte R01–R06 için ayrı açı taşır. [Salt okunur yükleyici](../apps/desktop/reference-trace.cjs) SHA-256 doğrular. `scene_samples` her robotu kendi eklemiyle hesaplar; UI aynı nanosaniyeye ait MuJoCo örneğini seçer ve dünya `tool0` değerlerini tabloda gösterir.
- [Kinematik süreç köprüsü](../apps/desktop/kinematics.cjs), [fizik süreç köprüsü](../apps/desktop/physics.cjs) ve [IPC doğrulaması](../apps/desktop/ipc.cjs) yalnız izinli komutlara açıktır. [Sözleşme](../docs/FAZ-08-DIJITAL-IKIZ.md) süreçler, kaynaklar, birimler ve saatleri tanımlar.
- Bağımlılıklar `three@0.187.0`, `@types/three@0.187.0`, `mujoco@3.6.0` ile kilitlendi. [pnpm](FAZ-08-pnpm.txt) ve [Pixi](FAZ-08-pixi.txt) kurulum kayıtları var.

İlk MuJoCo testinde `mj_step` sonrasında `xpos` bir önceki adımın türetilmiş konumuydu. `mj_forward` ile her örneğin konumu ve teması aynı fizik zamanına yenilendi; fizik testi yeniden geçmiştir. Bu, ürün kodunda tespit edilip düzeltilen bir zaman tutarlılığı hatasıydı.

## Değişen dosyalar

Yeni: `scenarios/phase08-reference-cell.json`, `scenarios/phase08-reference-joint-trace.json`, `scenarios/phase08-drop.json`, `models/fixtures/phase08-drop.xml`, `core/physics/drop_fixture.py`, `core/physics/test_drop_fixture.py`, `apps/desktop/physics.cjs`, `apps/desktop/reference-trace.cjs`, `apps/desktop/src/DigitalTwinPanel.tsx`, `apps/desktop/src/physics.test.ts`, `apps/desktop/src/reference-trace.test.ts`, `docs/FAZ-08-DIJITAL-IKIZ.md`, `reports/FAZ-08-TEST.md`.

Güncellenen: `pixi.toml`, `pixi.lock`, `apps/desktop/package.json`, `apps/desktop/pnpm-lock.yaml`, `core/kinematics/reference_service.py`, `core/kinematics/test_reference_service.py`, `apps/desktop/kinematics.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/kinematics.test.ts`, `apps/desktop/desktop-integration.cjs`, `docs/FAZ-07-KINEMATIK.md`, `docs/MIMARI.md`, `README.md`, `.gitignore`.

## Açık konular

- Kaynak referans URDF'de yerel mesh ve robot gövde kütle/ataleti yok. Three.js çubukları görsel iskelet; MuJoCo robot gövdeleri, robot-parça teması, yük paylaşımı ve gerçek robot dinamiği bu fazda **yok**.
- Faz 06 telemetrisinde eklem dizileri `null`. Hazırlanmış referans eklem iziyle robot başına yazılım eşleşmesi test edildi ve geçti; gerçek/sanal ölçülmüş kontrolör telemetrisiyle poz karşılaştırması yapılmadı. Sahnede görülen eklem girdisi `illustrative_joint_samples` kaynağıdır. Gerçek saha eşleşmesi açık kalır.
- Kullanıcının robot modelleri, gerçek baz/takım koordinatları, parça ve hücre engelleri bilinmiyor. Örnek dairesel yerleşim sahaya ait değildir.
- Vite ana JS paketi yaklaşık 3.65 MB; derleme geçti, boyut uyarısı var. Altı referans kol için son Electron oturumunda 1290 görüntü karesi gözlendi; bu, FPS kabul ölçümü değildir.
