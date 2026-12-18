# Faz 10 — sanal zaman koordinasyonu sözleşmesi

## Kapsam

`apps/desktop/coordination.cjs`, 1–6 sanal robotun hazır sinyalini bekleyen, bariyer açan, ortak başlangıç uygulayan ve grubu tamamlayan veya iptal eden deterministik bir durum makinesidir. `source: "virtual_barrier_model"` ve `mode: "simulation"` yanıtın zorunlu alanlarıdır. Kod TCP/PROFINET soketi açmaz; KRC2/KRC4 komutu üretmez. Önceki [sanal ağ deneyinin](FAZ-09-SANAL-AG.md) ölçülmemiş kusur parametrelerini gerçek robot verisi gibi kullanmaz. Robot hareket yörüngesi, TCP pozu ve fiziksel senkronizasyon bu fazda hesaplanmaz.

## Sürümlü arayüz

Electron kanalı `studio:coordination:run:v1` yalnız uygulamanın ana çerçevesinden çağrılır. İstek tam olarak şu dört alandan oluşur:

```json
{"schemaVersion":1,"command":"coordinate_virtual","robotCount":6,"scenario":"normal"}
```

`robotCount` tam sayı 1–6; `scenario` yalnız `normal`, `delayed_ready`, `missing_ready`, `duplicate_ready`, `timeout`, `group_cancel` olabilir. Fazladan alan, adres/port, yazma veya hareket isteği reddedilir. [Normal](../scenarios/phase10-normal.json) ve [grup iptali](../scenarios/phase10-group-cancel.json) örnek istekleri kayıtlıdır.

Yanıtta `schemaVersion`, `mode`, `source`, `robotCount`, `scenario`, `assumptions`, `groupState`, `readyRobotIds`, `barrierTimeNs`, `scheduledStartTimeNs`, `commonStartTimeNs`, `completionTimeNs`, `cancelTimeNs`, `cancelReason`, `finalSimTimeNs`, `robots[]`, `timeline[]` bulunur. Gerçekleşmeyen zamanlar `null` olur. `timeline[]` her olayın monoton `simTimeNs` değerini, eylemini, robotunu veya grup kimliğini, sonucunu, hazır sayısını, grup durumunu ve bütün sanal robot durumlarının kopyasını içerir. Durumlar `waiting`, `ready`, `running`, `completed`, `cancelled` olabilir. `scheduledStartTimeNs` yalnız planlanan zamandır; gerçekleşen başlangıç için `commonStartTimeNs` gerekir.

## Sanal zaman ve bariyer kuralı

Tüm zamanlar tam sayı nanosaniyedir; duvar saati kullanılmaz. Aşağıdaki değerler kullanıcı hücresinin ölçümü değil, sabit örnek girdilerdir:

| Parametre | Örnek değer |
|---|---:|
| İlk hazır sinyali | 10 ms |
| Sonraki robotlar arası hazır farkı | 5 ms |
| Hazır son tarihi | 100 ms |
| Bariyerden ortak başlangıca bekleme | 15 ms |
| Sanal çalışma süresi | 100 ms |

Son hazır sinyali kabul edilmeden bariyer açılmaz. Her robotun ilk hazır mesajı bir kere sayılır. Bariyer açılınca ortak başlangıç planlanır; tüm robotların `running` durumu aynı sanal damgada başlar. Tamamlama da bu başlangıçtan 100 ms sonradır. Hazır son tarihi geldiğinde grup hâlâ bekliyorsa tüm robotlar iptal edilir; sonradan gelen hazır sinyali yok sayılır. Aynı anda gelen hazır ve son tarih olsaydı hazır önce işlenirdi. İptal edilmiş grupta planlanan başlangıç gerçekleşmiş kabul edilmez.

| Senaryo | Enjeksiyon ve beklenen davranış (6 robot) |
|---|---|
| `normal` | R01–R06 hazır 10/15/20/25/30/35 ms; bariyer 35, ortak başlangıç 50, bitiş 150 ms. |
| `delayed_ready` | R06 hazır 80 ms; bariyer 80, ortak başlangıç 95, bitiş 195 ms. |
| `missing_ready` | R06 hazır sinyali yok; 100 ms'de hazır zaman aşımı, başlangıç yok. |
| `duplicate_ready` | R01 hazır mesajı 12 ms'de tekrar gelir; ikinci mesaj yok sayılır, başlangıç 50 ms kalır. |
| `timeout` | R06 hazır sinyali 120 ms'de gelir; grup 100 ms'de iptal edilmiş olduğundan sinyal yok sayılır. |
| `group_cancel` | Bariyer 35 ve başlangıç 50 ms için planlanır; 45 ms'de tüm grup iptal edilir, 50 ms başlangıcı yok sayılır. |

Bu model, eşzamanlı sanal *durum geçişini* doğrular; gerçek robotlar arasında saat eşlemesi, hareket başlama sapması veya fiziksel emniyet sonucu çıkarılamaz. Gerçek kontrolörle haberleşme için [ağ bağlantısı tasarımındaki](AG-BAGLANTISI.md) doğrulanmamış servis/opsiyon bilgileri gereklidir.
