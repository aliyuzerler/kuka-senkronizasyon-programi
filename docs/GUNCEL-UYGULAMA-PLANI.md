# Altı robot için güncel uygulama planı

16 Aralık 2026. Hedef topoloji bir bilgisayar, Ethernet switch ve en fazla altı KRC2/KRC4 kontrolörüdür. PROFINET IO ile TCP/IP ayrı bağlantı kanalları olarak ele alınır. PROFINET gerçek zamanlı çevrimsel trafik bir TCP servis portu üzerinden çalışmaz. Bu ayrım [PROFINET International](https://www.profinet.com/community/faq) tarafından açıklanır.

## Bugünkü durum

| Alan | Kanıtlanmış durum | Açık konu |
|---|---|---|
| Faz 00–01 | Envanter prototipi ve Electron/C++/SQLite altyapısı test edildi | Gerçek kontrolör özellikleri bilinmiyor |
| Faz 02 | 1, 3 ve 6 sanal adaptörün saat, durum ve arıza testleri geçti | Gerçek robot davranışı ölçülmedi |
| Faz 03 | Altı sanal pendant, ağ envanteri ve TCP port yoklaması test edildi | Gerçek PROFINET IO, KUKA TCP mesajları ve gerçek ekran alınmadı |
| Faz 04–16 | KRL, arşiv, sanal telemetri, referans kinematik/3B/fizik, sanal ağ ve bariyer, örnek yörünge, parça geometrisi, MuJoCo sabit kavrayıcı temasları, örnek kapsül çarpışma taraması, sanal arıza kilidi ve yazılım performans ölçümleri test edildi | Gerçek KRC2/KRC4 protokolü, sahadaki robot modeli/kalibrasyonu, çarpışma mesh'leri, bağımsız emniyet zinciri, fiziksel hareket ve saha performansı ölçülmedi |

## Sıradaki teslimatlar

| Çalışma | Çıktı | Kabul için gözlenecek sonuç |
|---|---|---|
| Bağlantı fizibilitesi, Faz 04–06 çalışmasına paralel | Her robot için KSS, ağ kartı/opsiyonu, PROFINET rolü, GSDML/I/O eşlemesi ve TCP servis belgesi kayıtları. Belgeli servis için salt okunur adaptör | Yerel sahte servisle protokol testleri. Uygun saha bilgisi gelirse tek kontrolörde belgeli veri okuma ve kayıt. Port yoklaması tek başına kabul sayılmaz. |
| Faz 04–06 | Sınırlı KRL editörü, arşiv/MADA kataloğu, sürümlü telemetri ve tekrar oynatma | Desteklenmeyen KRL reddi, salt okunur arşiv, zaman damgası/sıra/veri kalitesi testleri |
| Faz 07–09 | Kaynağı belirtilmiş robot modelleriyle kinematik, 3B hücre, ayrı MuJoCo fizik süreci ve sanal ağ kusurları | Eklem limitleri ve dönüşüm testleri. Aynı girdide tekrar üretilebilir fizik ve ağ deneyleri. Görüntü ile fizik saatleri ayrı ölçülür. |
| Faz 10–16 | 1, sonra 3, sonra 6 sanal robot için ortak zaman, yörünge, ortak parça, çarpışma, arıza ve performans | Zaman farkı, göreli TCP hatası, temas/çarpışma ve işlem gecikmesi ölçülür. Başarı yalnızca ölçülen ve raporlanan koşullar için bildirilir. |
| Faz 17–19 | Gerçek kontrolör fizibilitesi, bağımsız karşılaştırma ve Windows dağıtımı | Sürüm ve opsiyon bazlı uyumluluk matrisi, bağımsız sonuç karşılaştırması ve kurulum testleri |

Gerçek kontrolörle hareket için mevcut geliştirme kitinde uygulanmış veya doğrulanmış bir adaptör yoktur. Faz 17'nin teslimatı hareket komutu değil fizibilite raporudur. Saha hareketinin kabulü, kullanılacak gerçek arayüz ve bağımsız emniyet çalışması belirlendikten sonra ayrı mühendislik planında tanımlanacaktır. Bu belgedeki fazlar gerçek hücre senkronizasyonunu şimdiden kanıtlamaz.

Her faz sonunda kaynak ve bağımlılık sürümleri, test girdisi, beklenen ve gözlenen sonuç, PASS/FAIL/BLOCKED kararı, kanıt dosyası ve açık sorunlar raporlanır. Kullanıcı uygulamayı dener ve sonraki faza geçiş kararını verir. Yeni robot sayısı sınırı bütün güncel testlerde altı olarak korunur.
