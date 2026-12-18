# Robotlar bölümü — canlı arayüz testi

17 Aralık 2026. Kurulu `r6` Windows uygulaması, `C:\Users\DELL\AppData\Local\MultiRobotStudio\app` konumunda açıkken Robotlar sekmesi bilgisayar arayüzünden çalıştırıldı. Sonuçlar **yalnız sanal senaryolar** içindir; fiziksel KRC2/KRC4 kontrolörüne bağlantı denenmedi.

| Girdi / işlem | Beklenen | Gözlenen | Karar |
|---|---|---|---|
| Robotlar ekranını aç | Mod, çekirdek, veritabanı ve robot sayısı görünür | `SİMÜLASYON 0.1.0`, gerçek kontrolör bağlantısı yok, C++ çekirdeği `Hazır`, SQLite `Hazır`, 6 sanal panel | PASS |
| Robot sayısı listesini aç | Ürün sınırı en fazla 6 | Seçenekler yalnız `1, 2, 3, 4, 5, 6` | PASS |
| `6` robot, `Normal`, **Senaryoyu çalıştır** | Başlangıç ve tamamlanma adımları görülebilir | `4. Başladı · 0.0 s` adımında altı robot `Çalışıyor`; `8. Tamamlandı · 1.1 s` adımında R01–R06 `Tamamlandı`, eski veri sayacı `0` | PASS, sanal zaman |
| `6` robot, `Son robotun bağlantısı kopar` | Son sanal robot bağlantı kaybını gösterir | `7. Arıza sonrası · 1.1 s` adımında R06 `Bağlantı yok`, R01–R05 `Çalışıyor`, eski veri sayacı `1` | PASS, yalnız gösterim |
| R06 panelini büyüt | Ayrıntılı pendant ve ağ envanteri görünür | KRC2 profili, `KSS ve model bilinmiyor`, PROFINET/TCP `Bilgi bekleniyor`; switch portu, IPv4, TCP portu/servis adı ve PROFINET alanları var. Boş profilde TCP yoklama düğmesi pasif | PASS |
| `6` robot, `Son robotun verisi eskir` | Veri tazeliği çalışma durumundan ayrı görünür | R06 `Çalışıyor` ve `Eski veri`; diğer beş panel `Güncel`; eski veri sayacı `1` | PASS |
| `6` robot, `Son robot yeniden bağlanır` | Son robotun veri durumu düzelir, otomatik hareket başlamaz | `8. Yeniden bağlandı · 1.1 s` adımında R06 `Boşta` ve `Güncel`; eski veri sayacı `0` | PASS, sanal akış |
| Test sonunda `6` robot, `Normal` yeniden çalıştır | Ekran kullanılabilir normal durumda kalır | R01–R06 `Tamamlandı`, `8. Tamamlandı · 1.1 s`, eski veri sayacı `0`; uygulama açık bırakıldı | PASS |
| Gerçek robot IP'si, PROFINET IO veya TCP uygulama protokolü | Gerçek bağlantı ancak kontrolör kanıtlarıyla doğrulanabilir | IP girilmedi, port yoklaması ve gerçek kontrolör bağlantısı yapılmadı. Panelde `Kaydetmek bağlantı başlatmaz` uyarısı bulunuyor | BLOCKED, kapsam dışı saha kanıtı |

**Önemli sınır:** Bağlantı kaybı gösteriminde R01–R05 panelleri `Çalışıyor` kalıyor. Robotlar ekranındaki bu deney gerçek bir grup duruşu veya emniyet tepkisi kanıtı değildir. Yeniden bağlanma gösteriminde R06 `Boşta` kalır; otomatik iş başlatma yoktur.

Arayüzdeki ağ envanteri bu bilgisayara bilgi kaydeder; kayıt işlemi kontrolöre bağlantı başlatmaz. Gerçek robot bağlantısının mevcut durumu [Faz 19 test raporunda](FAZ-19-TEST.md) açık bırakılmıştır.
