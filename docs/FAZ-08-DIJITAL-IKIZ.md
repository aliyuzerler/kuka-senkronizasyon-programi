# Faz 08 3B sahne ve fizik sözleşmesi (v1)

## Kapsam

Bu fazda [kaynaklı KR 6 R900 sixx referans URDF](../models/reference/README.md) için Pinocchio eklem merkezleri ve `tool0` noktası hesaplanır. [Örnek hücre yerleşimi](../scenarios/phase08-reference-cell.json) altı bazın konumunu ve dönmesini metre/radyan cinsinden açıkça tanımlar. Yerleşim gerçek saha ölçüsü değildir. Layout SHA-256: `af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce`.

Three.js 0.187.0, bu noktaları renkli iskelet, sarı `tool0` işareti, baz etiketleri, 4 × 4 m örnek zemin ve turuncu parça olarak çizer. Çizilen çubuklar kaynak URDF mesh'i veya çarpışma geometrisi değildir. Takılı gerçek takımın şekli ve TCP kalibrasyonu bilinmiyor. Ölçekte 1 Three.js birimi = 1 m, Z yukarıdır.

MuJoCo 3.6.0, Electron ana sürecinin başlattığı **ayrı Python alt sürecinde** [sabit örnek fizik modeli](../models/fixtures/phase08-drop.xml) üzerinde çalışır. Model düzlem tipi zemin, yerçekimi `(0,0,-9.81)` m/s² ve başlangıçta 1 m yükseklikte 0.1 m kenarlı, 1 kg serbest kutu içerir. 4 × 4 m yalnız 3B görünümün gösterilen zemin alanıdır; MuJoCo düzlem çarpışması sonlu hücre sınırı değildir. Bu parametreler yalnız deney girdisidir; kullanıcının parçası veya robot yükü değildir. Fizik SHA-256: `edae7bbb0da8ab0a276df0410e400e9252fe8211cee87db778105fc98148463a`.

Referans URDF'de atalet/kütle elemanları ve kullanılabilir yerel mesh dosyaları bulunmadığı için robot gövdeleri MuJoCo dinamik/temas modeline eklenmedi. Kutu-robot teması, yük taşıma ve gerçek çarpışma bu fazda doğrulanmadı. [MuJoCo Python API](https://mujoco.readthedocs.io/en/stable/python.html) `mj_step` ile örneklenir; adım sonrası `mj_forward` türetilmiş gövde pozunu aynı zaman damgasıyla günceller.

## Sürüm 1 süreç arayüzleri

| Hizmet | İstek | Yanıt |
|---|---|---|
| Referans kinematik alt süreci | `{schemaVersion:1,modelId:"reference-kr6r900sixx",command:"scene",robotCount:1..6,jointRadians:[6 sayı]}` | `mode:"reference_simulation"`, URDF/layout karmaları, her robot için dünya çerçevesinde 8 zincir noktası, `tcpWorldM`, aynı eklem girişi |
| MuJoCo alt süreci | `{schemaVersion:1,command:"drop_fixture",steps:1..300}` | `source:"illustrative_physics_fixture"`, motor/fixture kimliği, 10 ms adım, `step`, `physicsTimeNs`, kutu konum/yönelim ve temas sayısı |
| Referans eklem örnekleri | `studio:reference-trace:get:v1` (argümansız) | Sabit SHA-256 dosyasından 0/1/2 s zamanlı, altı robot için ayrı radyan eklem dizileri; `source:"illustrative_joint_samples"` |
| Eklem örneğinden sahne | `{schemaVersion:1,modelId:"reference-kr6r900sixx",command:"scene_samples",robotCount:1..6,jointRadiansByRobot:[[6 sayı],…]}` | Her robotun kendi eklemiyle hesaplanmış zincir ve dünya `tool0` noktası |

Her iki istek de tek satırlık JSON, izin listeli ve yalnız yerel hesaplama içindir. Robot IP adresi, ağ bağlantısı, hareket veya dosya yolu kabul edilmez. Electron IPC ana pencere çerçevesini doğrular. Faz 07'nin [kinematik sözleşmesindeki](FAZ-07-KINEMATIK.md) `scene` komutu Faz 08 uzantısıdır.

## Saatler ve veri kaynağı

`physicsTimeNs` MuJoCo model zamanından türetilir; başlangıç 0 ns, adım farkı 10.000.000 ns. `visualClock` tarayıcının `requestAnimationFrame`/`performance.now()` akışıdır. Görüntü kareleri fizik örneklerinden bağımsız çizilir; oynatma seçilen fizik örneğini gösterir. Görüntü kare sayısının fizik adım sayısına eşit olması beklenmez. Bu ayrım gerçek kontrolör senkronizasyon ölçümü değildir.

Faz 06 telemetrisinde fiziksel eksen dizileri `null` olduğundan, 3B robot pozu o kayıtlardan türetilmez. Görselleştirme doğrulaması için [ayrı sabit referans eklem izi](../scenarios/phase08-reference-joint-trace.json) eklendi; SHA-256 `74955bfd81a5132fbd268b2b21b264960dfe18b822e600d1b935d1423034ec70`. Üç zaman damgasında R01–R06 eklemleri ayrı verilir. UI her örneği `scene_samples` ile kinematiğe gönderir, dönen dünya `tool0` pozunu iskelet ve sayısal tabloda gösterir ve aynı nanosaniyeye karşılık gelen MuJoCo parça örneğini seçer. Bu, **hazırlanmış referans örneğinin yazılım eşleşmesi** testidir; ölçülmüş robot telemetrisi değildir. Sahadaki telemetri eşleşmesi, tam kol modeli ve belgeli veri servisiyle ayrıca karşılaştırılmalıdır.

Faz 08 test prompt'undaki 24 robot satırı başlangıç kitinin tarihsel hedefidir. Kullanıcı tarafından belirlenen güncel üst sınır 6'dır; API ve arayüz 7 ve üzerini reddeder. [Test raporu](../reports/FAZ-08-TEST.md) ölçülen kapsamı ve blokeleri kaydeder.
