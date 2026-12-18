# Faz 02 sanal kontrolör sözleşmesi

Bu sürüm yalnızca çevrimdışı simülasyon içindir. KRC2 ve KRC4 adları örnek profil etiketleridir. Gerçek KSS sürümü, robot modeli ve RSI/EKI/ekran/dosya yetenekleri bilinmiyor. Sanal adaptörler KUKA yazılımını emüle etmez.

## C++ arayüzü

`IRobotAdapter` profil, bağlanma, hazırlanma, başlatma, tamamlama, bağlantı kesme, telemetri açma/kapatma, saat adımı ve durum görüntüsü yöntemlerini tanımlar. `SimRobotAdapter` bu sözleşmenin tek uygulamasıdır. Fiziksel bağlantı veya hareket komutu içermez.

Durum geçişleri `disconnected → idle → ready → running → completed` sırasındadır. Bağlantı kesilmesi bağlı herhangi bir durumdan `disconnected` durumuna geçer. Yeniden bağlanma `idle` durumuna döner. Geçersiz geçişler `false` döndürür ve mevcut durumu değiştirmez.

`VirtualClock` sıfır nanosaniyeden başlar ve yalnızca açık `advanceNs` çağrısıyla ilerler. Negatif veya taşma üreten adım reddedilir. Duvar saatinden okunmaz. Her robot aynı sanal zaman damgasını görür. Bu aşamada bağımsız kontrolör saat kayması veya ağ jitter modeli yoktur.

Bir robot bağlanınca telemetri sıra numarası 1 olur. Yeni sanal saat adımında telemetri açıksa sıra numarası artar. Telemetri kapatıldığında son güncel damga korunur. Son güncel damganın üzerinden 500.000.000 ns geçtiğinde kalite `stale` olur. Bu eşik örnek senaryo seçimi olup gerçek KRC2/KRC4 verisi değildir. Bağlantı kesilince kalite hemen `disconnected` olur.

## Süreç protokolü v1

Standart girdide tek JSON satırı kabul edilir. İstek en çok 4096 bayt olabilir. Sağlık isteği Faz 01 ile aynıdır. Senaryo isteği şu alanları birebir içerir.

`{"schemaVersion":1,"command":"scenario","robotCount":6,"fault":"none"}`

Güncel uygulamada `robotCount` 1 ile 6 arasında tam sayı olur. Başlangıç sürümündeki 12 ve 24 örnekleri kullanıcının yeni üst sınırı nedeniyle artık kabul edilmez. `fault` `none`, `disconnect`, `stale` veya `reconnect` olur. Diğer komutlar ve ek alanlar `unsupported_request` yanıtı ve çıkış kodu 3 üretir. Aynı giriş aynı JSON çıktısını üretir.

Başarılı yanıt `schemaVersion`, `mode=simulation`, `robotCount`, `fault`, `simTimeNs` ve `timeline` içerir. Her zaman adımında `stage`, `simTimeNs` ve `robots` bulunur. Her robotta `id`, `controllerFamily`, `kssVersion`, `modelId`, `capabilities`, `network`, `source`, `state`, `quality`, `sequence`, `simTimeNs`, `lastFreshNs` alanları vardır. Bilinmeyen yetenekler `null` olur. `network` alanındaki PROFINET ve TCP bilgileri, gerçek bağlantı doğrulanmadığı sürece boş veya `false` olur. Bu kayıt Faz 06'daki tam Telemetry sözleşmesi değildir. Özellikle robot TCP pozisyonu, eklem konumu ve gerçek alım zamanı içermez.

Senaryo 0 ns anında başlangıç, bağlantı, hazırlık ve başlatma kayıtları oluşturur. İlk saat adımı 100.000.000 ns'dir. Seçilen arıza son robota bu anda uygulanır. Son kayıt 1.100.000.000 ns anındadır. `none` senaryosu tamamlanma kaydı üretir. Arıza senaryoları tamamlandı durumuna geçirilmez.

`reconnect` örneği son robotu 100.000.000 ns anında bağlantısız duruma alır ve 1.100.000.000 ns anında `idle` durumunda yeniden bağlar. Bu, gerçek KUKA bağlantı süresine dair iddia değildir.

Electron ön yükleme katmanı yalnızca `runScenario(robotCount, fault)` yöntemini açar. Ana süreç göndereni ve alanları doğrular, C++ işlemini çalıştırır ve yanıtın temel şemasını denetler. Ekran, tamamlanmış deneyin kayıtlarını adım seçimiyle gösterir. Canlı hareket animasyonu yoktur.
