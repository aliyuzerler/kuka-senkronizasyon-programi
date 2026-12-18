# Faz 07 geliştirme raporu

15 Aralık 2026 — Windows, referans model kinematiği. Önceki fazın [Faz 06 test raporu](FAZ-06-TEST.md) incelendi: sanal telemetri yazılım testleri geçmişti; gerçek kontrolör verisi doğrulanmamıştı.

## Plan ve uygulama

1. Kullanıcı robotlarının tam kol modeli verilmediği için uygulama yalnızca kaynaklı ve sabit bir referans URDF üzerinde hesap yapacak. KRC2/KRC4 adlarından kol geometrisi çıkarılmayacak.
2. Pinocchio ile FK, yerel sönümlü IK, URDF eklem sınırları, Jacobian tekil değerini ve çerçeve dönüşümlerini hesaplayacak. Eigen ile bağımsız basit referans pozları doğrulanacak.
3. Sürüm 1 JSON ve Electron IPC yalnızca `model`, `fk`, `ik` isteklerine izin verecek; dosya yolu, ağ veya hareket komutu almayacak.
4. 6 robot panellerinden ayrı, açıkça referans olarak etiketlenmiş masaüstü deney ekranı ve otomatik testler eklenecek.

Referans: [sabit URDF](../models/reference/kr6r900sixx.urdf), SHA-256 `0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520`; [kaynak ve kapsam](../models/reference/README.md). URDF'nin ilk sürümü [bu kamuya açık sabit kayıttan](https://gist.github.com/gavanderhoorn/cfea4a8238e39a0c3b0a5c56d979c4d4/bf6424c286b5eb7224f7f294898e09d71536b387) alındı. Dosya başlığı onu ROS-Industrial Xacro çıktısı olarak tanımlar. Bu, kullanıcı robotlarından birinin kimliği değildir.

Windows bağımlılık ortamı [pixi.toml](../pixi.toml) ve [pixi.lock](../pixi.lock) ile sabitlendi: Python 3.12.16, Pinocchio 4.1.0, Eigen 5.0.1. `pixi install` ve kurulu sürüm sonucu [bağımlılık kaydında](FAZ-07-deps.txt). Çalışma zamanı `.pixi/envs/default` altındadır; depo kaynakları içine bağımlılık ikilileri eklenmedi.

İlk bağımlılık denemesinde conda-forge'da `Eigen 3.4.1` bulunmadı; `3.4.0` ise Pinocchio 4.1.0'ın Eigen 5 ABI'siyle uyuşmadı. Çözüm, kilitlenen Eigen 5.0.1 oldu. Windows'ta Unicode çalışma alanı yolunu `urdfdom` dosya adı olarak vermek başarısız oldu; SHA doğrulanmış XML içeriği `buildModelFromXML` ile yüklendi. Python'ı ortam aktivasyonu olmadan başlatınca NumPy SVD için DLL yükleme hatası görüldü; Electron alt sürecine `.pixi/envs/default/Library/bin` PATH olarak eklendi. Sonraki tüm testler geçti.

## Üretilenler

- [Kinematik hizmeti](../core/kinematics/reference_service.py): kaynak karması, altı eklem, SI sözleşmesi, FK, IK, limit, tekillik, dünya-baz dönüşümü; yalnız yerel hesap.
- [Sürüm 1 sözleşmesi](../docs/FAZ-07-KINEMATIK.md) ve [örnek istek](../scenarios/phase07-reference-fk.json).
- [Electron süreç köprüsü](../apps/desktop/kinematics.cjs), [IPC sınırı](../apps/desktop/ipc.cjs), [masaüstü deney paneli](../apps/desktop/src/KinematicsPanel.tsx).
- [Pinocchio testleri](../core/kinematics/test_reference_service.py), [Eigen bağımsız çerçeve testi](../core/tests/eigen_reference_tests.cpp), IPC testleri ve Electron entegrasyon deneyi.
- [Mimari güncellemesi](../docs/MIMARI.md) ve [Faz 07 test raporu](FAZ-07-TEST.md).

Değişen diğer dosyalar: `core/CMakeLists.txt`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/kinematics.test.ts`, `apps/desktop/desktop-integration.cjs`, `.gitignore`. Üretilen ekran kanıtı [FAZ-07-kinematics.png](FAZ-07-kinematics.png).

## Açık konular

- Gerçek R01–R06 kol modelleri, KSS/MADA, eksen sınırları, baz ve takım verileri verilmedi. Kinematik sonuçların sahadaki robotlara uygulanabilirliği doğrulanmadı. Kullanıcıdan tam kol modelleri istendi; yanıt bekleniyor.
- IK yerel çözüm arar; `no_solution_found` erişilemezlik kanıtı değildir. Çarpışma, yük, dinamik, PROFINET ve gerçek TCP bağlantısı bu modülün kapsamında değildir.
- UI yalnız baz çerçevesi FK/IK sunar. CLI'daki `worldToBase` dönüşümünün UI ayarı sonraki hücre yerleşimi çalışmasıyla açılabilir.
- Vite, Monaco içeren yaklaşık 3.08 MB ana JS paketine boyut uyarısı verdi; derleme başarılıdır.
