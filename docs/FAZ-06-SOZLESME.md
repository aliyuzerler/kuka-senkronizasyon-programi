# Faz 06 telemetri ve teşhis sözleşmesi

15 Aralık 2026. Bu fazda kaydedilen bütün örnekler C++ sanal kontrolör senaryolarından türetilir. Gerçek KRC2/KRC4 kontrolörüne telemetri bağlantısı yoktur.

## Telemetri örneği v1

Her örnek `schemaVersion=1`, `source=simulation`, `mode=simulation`, `robotId` (R01–R06), `sequence`, `adapterSequence`, `sampleTimeNs`, `receiveTimeNs`, `stage`, `state`, `quality`, `jointRad`, `tcpPose`, `io`, `controllerMode`, `alarms` alanlarını taşır.

- `sequence` telemetri kaydının robot başına 1'den başlayan sırasıdır. `adapterSequence` C++ sanal adaptörünün anlık görüntüdeki ayrı sıra değeridir. Aynı sanal zamanda farklı aşamalar kaydedilebilir.
- `sampleTimeNs` ve `receiveTimeNs` bu fazda sanal senaryo saatinden gelir ve eşittir. Bu eşitlik gerçek ağ gecikmesi ölçümü değildir. Zaman birimi nanosaniyedir ve 0'dan başlar.
- `quality` yalnızca `good`, `stale`, `disconnected` olabilir. Durum ve kalite birbirinden ayrı tutulur.
- Eksen açıları için `jointRad`, koordinat çerçevesi tanımlı metrelik TCP pozu için `tcpPose`, I/O ve gerçek kontrolör modu mevcut veri kaynağında bilinmediğinden `null` tutulur. Bunlar sıfır kabul edilmez. Sanal adaptör gerçek alarm akışı üretmediği için `alarms=[]` olur; gerçek robotta alarm yok anlamına gelmez.
- Şema v1 örneklerinin kaynağı yalnızca `simulation` olabilir. Gerçek adaptör eklenecekse yeni kaynak ve doğrulama sözleşmesi gerekir.

## Teşhis

Örnekler kayıt sırasına göre analiz edilir. Robot başına beklenen `sequence` atlandığında `missing`, daha önce görülen en büyük sıranın altına düştüğünde `out_of_order`, aynı olduğunda `duplicate` oluşur. `receiveTimeNs` önceki alma zamanından küçükse `receive_time_regression` oluşur. `receiveTimeNs - sampleTimeNs` 250.000.000 ns eşiğini aşarsa `delayed` oluşur. `stale` veya `disconnected` örneği ayrıca `quality` olayı üretir. Eşik uygulama test seçimidir, KUKA saha sınırı değildir.

Bu sınıflandırma bozuk örneklerin kaynağını kanıtlamaz. Gecikme testi yalnızca zamanları bağımsız girilmiş test örneklerinde anlamlıdır; mevcut C++ senaryo projeksiyonunda iki zaman aynıdır.

## Kayıt ve tekrar oynatma

SQLite metadata şeması sürüm 5'tir. Sürüm 1–4 verileri açılışta korunarak yükseltilir. `telemetry_sessions` tablosu oturum kimliği, oluşma zamanı, robot sayısı, arıza türü, örnek sayısı, JSON örnekleri ve JSON'un SHA-256 özetini saklar. Kayıtlı oturum açılırken özet ve örnek sayısı yeniden denetlenir. Tekrar oynatma kayıtlı JSON örneklerini kullanır, C++ senaryosunu yeniden çalıştırmaz.

`studio:telemetry:list:v1`, `studio:telemetry:record:v1` ve `studio:telemetry:get:v1` çağrıları yalnızca uygulamanın ana çerçevesine açıktır. `record` yalnızca 1–6 robot ve tanımlı sanal arıza adlarını kabul eder; keyfi dosya, ağ adresi veya hareket komutu kabul etmez. Örnek senaryo [phase06-six-stale.json](../scenarios/phase06-six-stale.json) dosyasındadır.
