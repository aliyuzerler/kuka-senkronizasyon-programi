# Faz 05 arşiv ve imaj kataloğu sözleşmesi

15 Aralık 2026. Bu modül yerel dosyaları salt okunur kataloglar. ZIP girdileri dosya sistemine çıkarılmaz. Gerçek KUKA yedeği, MADA semantiği, kontrolör geri yükleme uyumu veya disk imajı çalışabilirliği doğrulanmaz.

## Dosya seçimi ve sınırlar

- Dosya yolu yalnızca Electron'un yerel `openFile` penceresinden gelir. Renderer IPC üzerinden dosya yolu veya dosya baytı gönderemez.
- Arşiv biçimi ZIP'tir. En çok 100 MiB ZIP, 200 girdi, toplam 500 MiB açılmış veri ve tek girdide 50 MiB kabul edilir. Girdi başına SHA-256 ve CRC32 kontrol edilir. Mutlak yol, `..`, yinelenen yol, ters eğik çizgi ve sembolik bağ reddedilir. Hiçbir girdi diske çıkarılmaz.
- `.DAT` uzantılı girdilerde 1 MiB'e kadar metin UTF-8 veya açıkça seçilen Windows-1252 ile çözülür. Basit `NAME = VALUE` ve `DECL TYPE NAME = VALUE` atamaları ham metin olarak listelenir. Tanınmayan alan adları da korunur ve `interpretation=unknown` etiketi taşır. Kodlama çözülemezse dosya hash'i korunur, alanlar atlanır ve uyarı eklenir.
- Çevrimdışı imaj dosyası en çok 20 GiB olabilir. Akış halinde SHA-256 hesaplanır, içeriği açılmaz veya kopyalanmaz. Katalogda yalnızca metadata kalır.
- Beklenen SHA-256 kullanıcı tarafından girilirse eşleşme zorunludur. Bu eşleşme sadece girilen değere karşı dosya bütünlüğünü gösterir; değerin kaynağını doğrulamaz.

## Katalog verisi

SQLite metadata şeması sürüm 4'tür. Sürüm 1–3 açılışta 4'e taşınır. Her kayıt `id`, `label`, `revision`, `kind`, isteğe bağlı R01–R06 yuvası, kullanıcı girdiği kontrolör ailesi ve KSS sürümü, dosya adı, bayt boyutu, SHA-256, beklenen hash eşleşme durumu, manifest ve kayıt zamanı içerir. Aynı `label` ile tekrar içe alma yeni `revision` üretir. Dosya baytları ve mutlak yol veritabanında saklanmaz.

Manifest şeması sürüm 1'dir. ZIP manifestinde yol, açılmış bayt boyutu ve SHA-256 içeren girdiler, ham DAT atamaları, toplam açılmış boyut, kodlama ve uyarılar vardır. İmaj manifesti boş girdi listesi ve içeriğin yorumlanmadığını belirten uyarı içerir.

Karşılaştırma aynı türdeki iki kayıt için `added`, `removed`, `changed`, `sameFileHash`, `controllerFamilyMatch` ve `kssVersionMatch` üretir. Profil farkı geri yükleme kararı değildir; kullanıcı girdisinin farklı olduğunu bildirir. Fiziksel kontrolör doğrulaması yapılmaz.

## IPC ve örnekler

Ana çerçeveye sınırlı `studio:catalog:list:v1`, `studio:catalog:import:v1` ve `studio:catalog:compare:v1` çağrıları kullanılır. `import` çağrısı yalnızca tür ve doğrulanmış profil taşır. Dosya seçimi iptal edilirse katalog değişmez. Geri yükleme, kontrolöre yazma veya hareket çağrısı bulunmaz.

Deneme için [sentetik arşivler](../scenarios/archive/README.md) sağlanır. Bu arşivler KUKA yedeği değildir.
