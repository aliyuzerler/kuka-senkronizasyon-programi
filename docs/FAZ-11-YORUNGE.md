# Faz 11 — Referans yörünge sözleşmesi

16 Aralık 2026. Bu modül yalnız sabit, örnek bir hücre üzerinde hesap yapar. Model `reference-kr6r900sixx` adlı kaynaklı genel URDF'dir; SHA-256 `0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520`. Senaryo [phase11-reference-paths.json](../scenarios/phase11-reference-paths.json) dosyasından okunur; SHA-256 `90c90cb29a6d8e68807c00862addd9437b789f8b7bf97d6c2fdc2a70caec1455`. Bu kaynak modeli sahadaki KRC2/KRC4 veya robot gövdesi olarak kabul etmeyin.

## Girdi ve birimler

Python çekirdeği tek satırlık JSON alır: `schemaVersion: 1`, `command: plan_reference_trajectories`, `modelId`, `robotCount: 1..6`, `sampleCount: 11..31`, `limits`, sıralı `paths` ve isteğe bağlı pozitif `requestedDurationNs` (en fazla 30 s). Bilinmeyen alanlar reddedilir. Her yol `R01`...`R06` sırasındadır. Başlangıç altı eklem radyan cinsindedir. PTP hedefi altı eklem açısıdır. LIN bitiş ve CIRC ara/bitiş TCP ötelemeleri robotun **base** çerçevesinde metredir. Zaman nanosaniyedir; hesap saati simülasyon saatidir. Altı hız/ivme/jerk sınırı örnek senaryonun açıklayıcı değerleridir, KUKA teknik sınırı değildir.

Masaüstü `studio:trajectory:run:v1` IPC kanalı yalnız `{schemaVersion:1, command:"plan_reference_fixture", robotCount:1..6, requestedDurationNs:null|1000000000|2000000000|3000000000}` kabul eder. Böylece UI mevcut sabit senaryonun ilk N yolunu deneyebilir; serbest hedef, KRL, IP, port veya robot yazma komutu kabul etmez. Ana çerçeve kimliği doğrulanır; Python alt süreci 15 s süre ve 1 MB yanıt sınırıyla çalışır. Yanıtta sürüm, kaynak, model özeti, robot sayısı, 21 örnek ve robot kimlikleri kontrol edilir.

## Hesap

- PTP: eklem uzayında başlangıçtan hedefe beşinci dereceden `10u³−15u⁴+6u⁵` zaman profili. Sürekli eklem hızı, ivmesi ve jerk üst sınırları analitik katsayılarla denetlenir; 6 eklem için en büyük mutlak yer değiştirme kullanılır.
- LIN: sabit başlangıç TCP yöneliminde iki konum arasında düz öteleme. Her örnekte ters kinematik ve ileri kinematik uygulanır.
- CIRC: başlangıç, ara ve bitiş noktasından geçen çember yayı; sabit başlangıç TCP yönelimi. Örnek senaryoda ara nokta tam orta parametrededir. Bozuk veya aşırı uzun yay reddedilir.
- LIN/CIRC için yalnız **TCP ötelemesinin** sürekli hız, ivme ve jerk üst sınırları hesaplanır. Çemberde eğrilik terimleri üst sınıra eklenir. Bu, sürekli eklem hızı/ivmesi/jerk sınırı veya yönelim dinamiği kanıtı değildir.
- Her yolun asgari süresi hesaplanır; ortak süre bunların en büyüğü veya daha uzun istenen süredir. İstenen süre asgari süreden kısaysa `duration_below_limit` döner. Tüm yolların ilk/son örnek zamanları aynıdır. LIN/CIRC için ardışık **örneklenmiş** eklem farkı 0,25 rad üzerindeyse ret verilir; örnekler arası süreklilik kanıtlanmaz.
- Eklem konum sınırları URDF'den gelir. Açıkça menzil dışı hedefler, çözülemeyen IK, bozuk çember ve sürüm/kimlik uyumsuzlukları reddedilir. IK yalnız 21 noktada çözüldüğü için aradaki erişilebilirlik de kanıtlanmaz.

## Çıktı ve önizleme

Yanıt `mode: reference_simulation`, `source: public_reference_urdf`, model SHA-256, asgari/ortak süre ve her yolda `minimumDurationNs`, `commonDurationNs`, `pathLengthM`, `continuousLimitDomain`, `continuousUpperBounds`, `jointDynamicsCertified`, örneklerde `sampleTimeNs`, `jointRadians`, hedef/elde edilen base TCP ötelemesini taşır. PTP için `jointDynamicsCertified=true`; LIN/CIRC için `false`. Bu alan yalnız yukarıdaki matematiksel modelin ilan edilen sınır alanını ifade eder; saha sertifikası değildir.

Yörünge sekmesinde bir robotun TCP yol çizgisi veya seçilen örnekte kaynak URDF'nin eklem iskeleti Three.js ile gösterilir. İskelet pozları referans kinematik sürecinden gelir. Sekme gizlenince WebGL kaynakları temizlenir; geri dönünce görünüm yeniden kurulur. Bu bir **örnek kare ve yol çizgisi** önizlemesidir; sürekli robot animasyonu, parça/robot çarpışması veya MuJoCo robot dinamiği içermez.

## Gerçek bağlantı sınırı

Faz 11 kodu PROFINET IO, KRC2/KRC4 TCP uygulama protokolü veya robot hareket komutu içermez. Faz 06 ağ ekranında girilen IP/port yalnız envanter ve TCP port yoklaması içindir; açık port, KUKA protokolüyle haberleşildiği anlamına gelmez. Faz 10 sanal bariyeri ile Faz 11 yolları yürütme zincirinde birleştirilmedi. Gerçek model/opsiyon/KSS sürümü, güvenlik arayüzü, kontrolör protokol belgesi, ölçülmüş ağ ve hareket izleri olmadan altı gerçek robotun senkron çalıştığı sonucuna varılamaz.
