# Faz 17 — gerçek kontrolör fizibilitesi

17 Aralık 2026. Kapsam: bir PC, Ethernet switch ve en fazla altı KR C2/KR C4 kontrolörü. Bu belge bir saha devreye alma onayı değildir. Başlangıçtaki `MULTI-ROBOT-STUDIO-CODEX.zip` içeriği yol haritası, faz istemleri, genel tasarım belgeleri ve boş envanter şablonu içeriyor; R01–R06'ya ait kontrolör envanteri, kurulu opsiyon kaydı veya TCP mesaj protokolü içermiyor. Yetkili mühendis incelemesi henüz alınmadı.

## Kaynakların doğruladığı sınır

| Üretici/standart kaynağı | Yayımlanmış bilgi | Çıkarılamayacak sonuç |
|---|---|---|
| [KUKA System Software](https://www.kuka.com/kss) | PROFINET gibi fieldbus eşlemesi WorkVisual üzerinden yapılır; KUKA.EthernetKRL TCP/IP veri alışverişi için bir opsiyondur. KUKA.RoboTeam ayrı bir ortak çalışma seçeneğidir. | Bu paketlerin kullanıcı kontrolörlerinde kurulu olduğu, bizim uygulamanın bu protokolleri konuştuğu veya altı robotu hareket ettirebildiği. |
| [KR C2 PROFINET 2.3 ürün kaydı](https://my.kuka.com/s/product/krc-upgrade-profinet-23/01t58000003cPjeAAE?language=en_US) | Üretici, KR C2 PROFINET 2.3 kılavuzunu KSS 5.5 ve 5.6 için listeler. Kılavuzun içeriğine erişim oturum gerektirir. | Tüm KR C2'lerde bu opsiyonun bulunduğu veya başka KSS sürümlerinin desteklenmediği. |
| [KUKA.PROFINET -/S 5.0 ürün kaydı](https://my.kuka.com/s/product/kukaprofinet-s-50/01t58000005qXnzAAE?language=en_US) | KR C4/KR C4 compact, KSS 8.6, WorkVisual 6.0 koşulları listelenir. M/S 5.0 ile -/S 5.0 aynı kontrolörde birlikte kurulamaz. İlgili işletim kılavuzu oturum gerektirir. | Kullanıcının KR C4 kontrolöründe bu sürümün veya lisansın bulunduğu. |
| [PI North America iletişim kanalları](https://us.profinet.com/profinet-communication-channels/) | PROFINET RT, TCP/IP katmanını atlayarak Ethernet çerçeveleri kullanır; TCP/IP bazı kritik olmayan işler için ayrı kanaldır. | TCP port yoklamasının PROFINET IO veri alışverişini kanıtladığı. |

Kaynaklar 17 Aralık 2026 tarihinde incelendi. Site envanteri veya lisans kanıtı yerine kullanılmaz.

## Mevcut yazılım sınırı

- `R01`–`R06` yerel SQLite ağ profilleri IP, fiziksel switch portu, TCP portu/servis adı ve beyan edilen PROFINET rolünü tutar. `verified` değeri `false` kalır.
- TCP yoklaması yalnız TCP el sıkışması yapar, uygulama verisi göndermez. Bir portun açılması servisin KUKA'ya ait olduğunu veya robot verisi sunduğunu göstermez.
- PROFINET IO yığını, KUKA'ya özgü TCP mesaj kodlayıcısı, gerçek telemetri ve robot komut kanalı yoktur.
- Faz 17 fizibilite isteği ağ açmaz, dosya değiştirmez ve robotu hareket ettirmez. Kullanıcının yazdığı belge/kayıt adı bağımsız kanıt sayılmaz.
- Gerçek adaptör durumu **her durumda `adapter_blocked`**. Gerekli saha verileri elde edilse bile yeni sürümde protokol uygulaması, izin listesi ve doğrulama gerekecek.

## Ayrı ağ tasarım koşulu

Sahada PC'nin robot trafiğine ayrılmış fiziksel NIC veya mühendisçe onaylanmış ayrı VLAN kullanması; kontrolörler ve ilgili PLC/switch portlarının belgelenmesi öngörülür. Ofis ağına yönlendirme, güvenlik duvarı ve üretim ağındaki diğer cihaz etkileri saha ağ planında incelenmelidir. Uygulama bu ayrımı tek başına kuramaz veya doğrulayamaz. Kullanıcının tarif ettiği tek switch topolojisiyle ağ segmentasyonu yapılmış olduğu varsayılmaz.

## Sürümlü arayüz sözleşmesi

`studio:feasibility:assess:v1` yalnız Electron ana pencere çerçevesinden çağrılır. İstek tam sekiz anahtar içerir. `robotId` sadece R01–R06, `controllerFamily` sadece `unknown|KRC2|KRC4` olabilir. Diğer beş metin alanı en fazla 160 karakterdir. Fazladan `write`, `motion`, `command`, `host` gibi anahtarlar reddedilir. IP/port renderer girdisinden değil yerel ağ envanterinden alınır.

```json
{
  "schemaVersion": 1,
  "robotId": "R01",
  "controllerFamily": "KRC4",
  "kssVersion": "8.6",
  "optionPackage": "KUKA.PROFINET -/S",
  "optionVersion": "5.0",
  "protocolSpecRef": "SADECE TEST ÖRNEĞİ",
  "engineerReviewRef": "SADECE TEST ÖRNEĞİ"
}
```

Bu örnekte `assessment` yine `adapter_blocked` döner. `publishedExamples` yalnız KUKA'nın genel ürün belgelerine işaret eder. `capabilities` içinde `applicationTelemetry`, `profinetIo`, `robotWrite`, `motion` daima `false`; `tcpPortProbe` yalnız kayıtlı IP/port bulunduğunda `true` olur. `tcpPortProbe` ölçülmüş erişilebilirlik sonucu değil, mevcut yoklama düğmesinin kullanılabilirliğidir. Yanıt `mode: feasibility_only` taşır. Form verileri kalıcı olarak kaydedilmez.

## Saha doğrulaması için gerekenler

Her R01–R06 kontrolörü için tam model/seri, KSS sürümü, Ethernet/PROFINET donanımı, kurulu ve lisanslı opsiyonların ad/sürümü, WorkVisual projesi ve PROFINET rolü/GSDML/IO eşlemesi; kullanılacak TCP servisi varsa ürün kılavuzu, port, mesaj şeması ve salt okunur değişken listesi gerekir. Yetkili mühendis, ağ ayrımı ve veri erişim yetkisini onaylamalıdır. Bunlar olmadan IP girişinden gerçek haberleşme veya altı robot senkronu sonucu çıkarılamaz.

Sonraki uygulama adımı: belirli kontrolör sürümü ve servis belgesi doğrulandıktan sonra ayrı bir salt okunur adaptör; bağımsız saha testi. Hareket/yazma desteği bu fazın kapsamında değildir.
