# Faz 03 panel ve bağlantı sözleşmesi

Faz 03 uygulaması 1–6 sanal robot paneli gösterir. `virtualRobotScreen` yalnızca `source=simulation` olan veriyi ekran modeline dönüştürür. Her panel `SANAL PENDANT` olarak etiketlenir. Büyütülen panel aynı kayıtlı durumun daha büyük görünümüdür. Canlı kontrolör ekran akışı değildir. `IReadOnlyScreenAdapter` gerçek ekran için arayüzdür. `UnconfiguredRealScreenAdapter` çerçeve üretmez ve yazma yöntemi içermez.

Masaüstü IPC v1 yöntemleri `getStatus()`, `runScenario(robotCount,fault)`, `getNetworkProfiles()`, `saveNetworkProfile(profile)` ve `probeTcp(robotId)` ile sınırlıdır. Yalnızca yerel ana pencerenin ana çerçevesi kabul edilir. `runScenario` sayısı 1–6 aralığındadır. `probeTcp` yalnızca R01–R06 kimliklerinden birini ve SQLite'da kayıtlı IPv4 adresi ile TCP portunu kullanır. İstekte keyfi hedef IP veya uygulama verisi gönderme yöntemi yoktur.

SQLite metadata sürüm 2 içinde altı `network_profiles` satırı saklanabilir. Profil alanları `robotId`, `switchPort`, `ipAddress`, `tcpPort`, `tcpService`, `profinetRole`, `deviceName`, `verified` biçimindedir. Boş alanlar bilinmeyen bilgiyi temsil eder. `verified` yalnızca `false` kabul eder. Faz 01 sürüm 1 dosyası otomatik olarak sürüm 2'ye taşınır. Arayüzde PROFINET rolü seçimi gerçek rolün doğrulandığı anlamına gelmez.

TCP yoklaması bir soket bağlantısı kurar ve hemen kapatır. Uygulama katmanında bayt göndermez. Başarılı yoklama sadece port erişimini gösterir. PROFINET IO trafik türü ve TCP servis portu [ağ bağlantı tasarımında](AG-BAGLANTISI.md) ayrı açıklanır. Gerçek robot bağlantısı için henüz kurulu KSS/opsiyon ve servis belgeleri verilmedi.

Yeniden bağlanma senaryosu `reconnect` adını kullanır. Son sanal robot 0,1 s anında bağlantısız olur ve 1,1 s anında `idle` durumuna döner. Bu süreler yalnızca sanal test verileridir.
