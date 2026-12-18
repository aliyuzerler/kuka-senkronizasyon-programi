# Faz 09 — sanal saat ve ağ deneyi sözleşmesi

## Sınır ve kaynak

`apps/desktop/network-sim.cjs` Electron ana sürecinde, duvar saatine başvurmadan ve soket açmadan olay listesini hesaplar. `source: "illustrative_network_model"` ve `mode: "simulation"` zorunludur. R01–R06, gerçek kontrolörler değil soyut mesaj kaynaklarıdır. Bu modül PROFINET IO çevrimini, TCP tekrar iletimini, KRC2/KRC4 servislerini, fiziksel switch'i veya hareketi modellemez. Önceki fazdaki TCP port yoklamasıyla ayrı yoldadır.

## Sürümlü IPC isteği

Kanal `studio:network-experiment:run:v1`; yalnız uygulamanın ana Electron çerçevesinden çağrılır. İstekte tam olarak şu alanlar bulunur:

```json
{"schemaVersion":1,"command":"network_experiment","robotCount":6,"seed":42,"profile":"combined"}
```

`robotCount` tam sayı 1–6, `seed` tam sayı 0–4294967295, `profile` yalnız `clean`, `delay`, `jitter`, `loss`, `drift`, `reorder`, `combined` olabilir. Fazladan alan, farklı sürüm, ağ adresi, port veya hareket komutu reddedilir. [Örnek istek](../scenarios/phase09-network-combined.json) doğrudan bu şemadadır.

## Sanal zaman ve olaylar

Süreler tam sayı nanosaniye olarak tutulur; saat `0` ile başlar. Her robot 0–9 sıra numaralı 10 soyut mesajı 10 ms dönemle üretir. Temel iletim gecikmesi 2 ms'dir. Bunlar ölçüm değil, sabit deney girdileridir.

| Profil | Enjeksiyon |
|---|---|
| `clean` | Yalnız 2 ms temel gecikme. |
| `delay` | Her teslimata ek 6 ms. |
| `jitter` | Seed'li tamsayı üreteciyle her teslimatta −2 ila +2 ms ek süre. |
| `loss` | Robot başına 4–8 arası seed'le seçilen bir mesaj teslim edilmez. Bu bir olasılıksal saha kayıp oranı değildir. |
| `drift` | Cihaz zaman damgasına +100 ppm doğrusal kayma eklenir; teslim saatine etkisi yoktur. |
| `reorder` | Sıra 2 mesajına ek 15 ms verilerek sıra 3'ten sonra teslim edilir. |
| `combined` | Yukarıdaki beş kusur birlikte uygulanır. |

Üreteç 32 bit LCG'dir: `state = (1664525 × state + 1013904223) mod 2^32`. Aynı seed ve profil aynı JSON olay izini verir. Farklı seed, jitter ve/veya kayıp seçimini değiştirebilir; `clean` profilinde seed doğal olarak etkisizdir.

Yanıt `schemaVersion`, `mode`, `source`, `profile`, `seed`, `robotCount`, `assumptions`, `finalSimTimeNs`, `robots[]`, `events[]` taşır. Olaylar `eventTimeNs`, ardından robot kimliği ve sıra ile sıralanır. Her olayda `sendTimeNs` sanal gönderim, `deviceTimeNs` kaymalı cihaz damgası, `receiveTimeNs` sanal alım veya kayıpta `null`, `delayNs` veya `null`, `disposition` (`accepted`, `lost`, `rejected_stale`) bulunur. Kayıp olayının `eventTimeNs` değeri gönderim zamanıdır. Alıcı her robot için en yüksek kabul edilmiş sırayı tutar; daha küçük veya eşit sırayı eski diye reddeder. Bu ret uygulama seviyesi örnek tazeliği kuralıdır, TCP veya PROFINET davranışı iddiası değildir.

`robots[]` içinde `sent`, `accepted`, `lost`, `rejectedStale`, yalnız kabul edilen mesajların `meanAcceptedDelayNs` değeri ve son örneğin `finalDeviceClockErrorNs` değeri yer alır. `sent = accepted + lost + rejectedStale` olmalıdır. 100 ppm profili için 90 ms sonunda cihaz saat farkı 9000 ns'dir. Fizik, görüntü ve Faz 06 telemetri saatleri bu deneyin sanal alım saatine bağlanmaz; veri kaynakları karıştırılmaz.

## Doğrulama sınırı

Bir ağın gerçek gecikme, jitter, kayıp, saat kayması ve sıra dağılımı ancak gerçek topoloji, belgeli kontrolör servisi ve zaman damgalı ölçümle çıkarılabilir. Deneyin sayıları bu ölçümlerin yerine geçmez. Gerçek bağlantı, PROFINET uyumluluğu ve koordineli robot hareketi bu fazın kabul sonucu değildir.
