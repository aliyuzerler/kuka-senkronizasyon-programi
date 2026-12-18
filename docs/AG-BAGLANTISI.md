# Altı robot için Ethernet bağlantı tasarımı

Kullanıcının güncel topolojisi bir bilgisayar, bir Ethernet switch ve en fazla altı KRC2/KRC4 kontrolörüdür. Her kontrolör için switch üzerindeki fiziksel port, IPv4 adresi ve varsa TCP servis portu ayrı kaydedilir. Başlangıç arşivindeki 12 ve 24 robot örnekleri güncel üst sınırı değiştirmez.

PROFINET IO ve TCP/IP aynı Ethernet altyapısında bulunabilir. PROFINET RT çevrimsel verileri Ethernet katmanında taşır ve TCP port numarasıyla eşitlenemez. TCP/IP, PROFINET içindeki gerçek zamanlı olmayan işler veya kontrolördeki ayrıca belgelenmiş bir servis için kullanılabilir. Bu ayrım [PROFINET International'ın açıklamasına](https://www.profinet.com/community/faq) ve [PI North America'nın kanal tanımına](https://us.profinet.com/profinet-communication-channels/) dayanır.

| Alan | Şu anda kaydedilen bilgi | Yorum |
|---|---|---|
| Robot kimliği | R01–R06 | Uygulama üst sınırı altı |
| Switch portu | Kullanıcının girdiği fiziksel port etiketi | TCP servis portundan ayrı |
| Robot IPv4 adresi | Kullanıcının girdiği adres | Henüz robot kimliği doğrulaması yok |
| TCP servis portu ve adı | Kullanıcının girdiği değer | Port erişimi ayrıca yoklanabilir |
| PROFINET rolü ve cihaz adı | `unknown`, `io-device` veya `io-controller` ve ad | Kurulu opsiyon ve GSDML henüz bilinmiyor |
| Doğrulama | Her kayıt için `false` | Alanı doldurmak uyumluluk kanıtı değildir |

Yerel `network_profiles` SQLite tablosu sürüm 2'dir. Faz 01 sürüm 1 dosyası açılışta sürüm 2'ye yükseltilir. Arayüz bağlantı bilgisini robot başına saklar. Bu işlem robotla bağlantı kurmaz. `Kayıtlı TCP portunu yokla` düğmesi yalnızca kayıtlı IPv4 adresi ve porta TCP el sıkışması yapar. Uygulama katmanı verisi göndermez. Başarı sonucu `TCP portu erişilebilir` anlamına gelir. Robot servisinin kimliği, veri formatı, komut yetkisi ve çalışma güvenliği hakkında sonuç vermez. Bu davranış yerel sahte TCP sunucusuyla test edildi.

C++ tarafındaki `IReadOnlyTransport` sözleşmesi PROFINET IO ve TCP/IP'yi ayrı türler olarak tanımlar. PROFINET gerçek zamanlı yığını uygulanmadı. TCP istemcisi genel bir bağlantı yoklamasıdır. KUKA'ya özgü bir mesaj biçimi uygulanmadı. Gerçek ekran için `IReadOnlyScreenAdapter` sözleşmesi vardır. Kurulu protokol doğrulanana kadar gerçek görüntü kaynağı çerçeve üretmez.

Gerçek protokol adaptörünü seçebilmek için robot başına KSS sürümü, KRC donanımı ve ağ kartı, yüklü KUKA opsiyonu/lisansı, PROFINET rolü ve GSDML/IO eşlemesi, TCP servisinin adı, portu ve mesaj formatı gerekir. KRC2 veya KRC4 adı bu bilgilerin yerine geçmez. Mevcut çalışma yalnızca sanal durumları ve yerel ağ envanterini gösterir.

Faz 17'de eklenen **Saha fizibilitesi** sekmesi bu eksikleri robot başına değerlendirir. Değerlendirme kontrolöre bağlanmaz; genel üretici ürün belgelerini ancak örnek kaynak olarak gösterir. Salt okunur gerçek adaptörün koşulları ve sürümlü istek/yanıt sözleşmesi [Faz 17 teknik belgesinde](FAZ-17-GERCEK-KONTROLOR.md) açıklanır.
