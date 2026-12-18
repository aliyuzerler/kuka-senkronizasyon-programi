# Faz 18 — bağımsız kinematik karşılaştırması ve saha kabul planı

17 Aralık 2026. Faz 17'nin gerçek kontrolör kanıtları hâlâ eksik. Kullanıcı, lisanslı KUKA.OfficeLite ve RoboDK kurulumunun henüz bulunmadığını bildirdi; bu ürünlerle karşılaştırma yapılmadı. Bu fazda yalnız çevrimdışı, kaynaklı örnek model üzerinde matematik karşılaştırması yapıldı.

## Karşılaştırılan şey

Birincil hesap: [Pinocchio tabanlı servis](../core/kinematics/reference_service.py), sabit SHA-256 ile denetlenen `reference-kr6r900sixx` URDF dosyasını yükler. Bağımsız hesap: [Eigen C++ zinciri](../core/verification/eigen_fk_cli.cpp), aynı URDF'deki altı eklem eksenini, ötelemelerini ve sabit `tool0` dönüşümünü ayrı kod olarak uygular. Bu bağımsız **hesap algoritmasıdır**; geometri kaynağı ortaktır. Aynı geometriye ait iki hesaplamanın yakın olması, URDF'nin sahadaki robot kolu, MADA, baz veya takım ile eşleştiğini kanıtlamaz.

[Altı robot örneği](../scenarios/phase18-reference-six.json) altı farklı eklem vektörü içerir. [Karşılaştırma aracı](../core/verification/compare_reference.py) her vektörde `base_link → tool0` konumunu ve 3×3 yönelim matrisini karşılaştırır. Ayrıca sabit örnek hücre yerleşimi üzerinden her robotun dünya çerçevesindeki TCP noktasını karşılaştırır. Gerçek eklem telemetrisi veya ölçülmüş baz dönüşümü kullanılmaz.

## Sürüm 1 çevrimdışı sözleşmesi

`compare_reference.py` stdin'den en çok 4096 karakterlik tek JSON satırı alır. Yalnız aşağıdaki tam anahtar kümesi kabul edilir. IP, dosya yolu, robot komutu, yazma ve robot sayısı girişi yoktur.

```json
{"schemaVersion":1,"command":"compare_reference_kinematics","scenarioId":"phase18-reference-six"}
```

Yanıt `schemaVersion:1`, `mode:"offline_independent_reference"`, sabit `modelId`/`modelSha256`/`scenarioSha256`, `robotCount:6`, `sampleCount:6`, robot başına `positionErrorM`, `rotationMatrixError`, `worldTcpErrorM`, maksimumlar, eşikler, `decision` ve `physicalValidation:false` alanlarını taşır. Geçersiz istek hata JSON'u ve sıfır olmayan çıkış kodu verir. Örnek çalıştırmanın tam sonucu [ölçüm JSON'unda](../reports/FAZ-18-comparison.json).

Karar eşiği her pozisyon farkı için `1e-10 m`, 3×3 dönme matrisi Frobenius normu için `1e-10` olarak seçilmiş **sayısal regresyon eşiğidir**. Robot doğruluk toleransı, ölçüm belirsizliği veya emniyet sınırı değildir. Bu koşuda en büyük baz/TCP konum farkı `0 m`, dönme matrisi farkı yaklaşık `1.59e-16`, dünya TCP farkı `0 m` olarak hesaplandı; değerler aynı örnek geometri ve kayan nokta işlemlerine aittir. [Ham sonuç](../reports/FAZ-18-comparison.json) tek tek altı satırı içerir.

Çalıştırma (PowerShell, depo kökünde):

```powershell
cmake -S core -B core/build-phase18-clean -G Ninja
cmake --build core/build-phase18-clean
$env:PATH = (Resolve-Path .pixi/envs/default/Library/bin).Path + ';' + $env:PATH
'{"schemaVersion":1,"command":"compare_reference_kinematics","scenarioId":"phase18-reference-six"}' | & ./.pixi/envs/default/python.exe core/verification/compare_reference.py
```

Windows'ta derlenmiş çalışma alanında [DENE-FAZ18.cmd](../DENE-FAZ18.cmd) dosyası aynı karşılaştırmayı tek adımda başlatır. Test çıktısındaki `decision:PASS` yalnız sayısal örnek model eşleşmesidir; `physicalValidation:false` kalır.

## Model farkları ve belirsizlikler

| Konu | Bu fazda bilinen | Sahada bilinmeyen / gereken kanıt |
|---|---|---|
| Eklem zinciri | İki uygulama aynı hash ile sabit örnek URDF dönüşümlerini kullanıyor. | R01–R06 gerçek robot modelleri, MADA, harici eksenler ve kalibrasyon verisi. |
| Baz ve TCP | Örnek hücre JSON'undaki baz pozları ve URDF `tool0` kullanılıyor. | Ölçülmüş baz, kullanıcı takımı ve ölçüm belirsizliği. |
| Yönelim | Matris elemanı farkı raporlanıyor. | Fiziksel yönelim ölçümü ve kalibrasyon belirsizliği. |
| Yük ve dinamik | Bu karşılaştırma yalnız kinematik. | Gerçek yük, rijitlik, temas, sürtünme, tork ve izleme hatası. |
| Zaman ve ağ | Faz 16 bilgisayar iş yükü ölçümleri ayrı. | PROFINET/TCP uygulama çevrimi, kontrolör zaman damgaları ve altı robot senkron ölçümü. |
| Çarpışma ve emniyet | Önceki fazların örnek geometri taraması sertifikalı emniyet değildir. | Sahaya ait engeller, emniyet fonksiyonları, bağımsız risk değerlendirmesi. |

Fiziksel ölçüm yapılmadığı için **saha konum/yönelim belirsizliği sayısallaştırılamadı**. Sayısal `1e-10` eşiği buna eklenemez veya fiziksel hata üst sınırı olarak kullanılamaz. OfficeLite/RoboDK karşılaştırması da yapılmadı; kullanıcı bu yazılımların henüz olmadığını bildirdi.

## Ayrı saha risk değerlendirmesi ve kabul sırası

Bu bölüm bir devreye alma prosedürü veya emniyet onayı değil; yetkili saha ekibinin hazırlayacağı inceleme için kabul planıdır. Olasılık/şiddet puanı gerçek hücre bilgisi olmadan uydurulmadı.

| İncelenecek tehlike / hata | Mevcut durum | Saha kabulü öncesi istenen bağımsız kanıt |
|---|---|---|
| Yanlış kontrolör/servise bağlanma | IP/port kaydı doğrulanmamış, yalnız TCP port yoklaması var. | Kontrolör seri/model, KSS, ağ kartı, lisanslı opsiyon, servis şeması ve mühendisçe onaylı ağ topolojisi. |
| Hatalı baz/takım veya model eşlemesi | Örnek URDF ve hücre düzeni kullanılıyor. | Her robot için ölçülmüş baz/takım, gerçek MADA/model eşleşmesi ve bağımsız ölçüm raporu. |
| Robotlar arası zaman uyuşmazlığı | Sadece sanal bariyer ve bilgisayar süresi ölçüldü. | Gerçek kontrolörlerden alınmış zaman damgaları ve kabul eşiği önceden tanımlı bağımsız saha ölçümü. |
| Çarpışma, sıkışma, beklenmeyen hareket | Gerçek hareket/yazma yolu kapalı. | Hücreye özel tehlike analizi, koruyucu donanım ve yetkili emniyet mühendisinin doğrulaması. |
| Ağ arızası veya eski veri | Sanal arıza deneyleri var; gerçek protokol yok. | Salt okunur saha bağlantısında kopma/eski veri davranışı; gerçek üretim kararlarına bağlamadan kayıt. |

Önerilen kabul kapıları: **(1)** R01–R06 envanteri ve yetki, **(2)** lisanslı simülatör varsa gerçek modelle çevrimdışı karşılaştırma, **(3)** saha baz/TCP kalibrasyonu ve belirsizlik raporu, **(4)** ayrı ağda belgeli salt okunur telemetri ve zaman damgası deneyi, **(5)** bağımsız emniyet incelemesi. Faz 18'de yalnız örnek modelin matematik karşılaştırması tamamlandı. Diğer kapılar BLOCKED. Uygulamada gerçek hareket veya yazma etkinleştirilmedi.
