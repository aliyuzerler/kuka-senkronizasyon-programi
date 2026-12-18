# Faz 04 KRL Studio sözleşmesi

15 Aralık 2026. Bu sözleşme uygulamanın kendi sınırlı sanal dilini tarif eder. KRC2/KRC4 veya belirli bir KSS sürümünde derlenebilirlik ve çalıştırılabilirlik iddiası değildir. Düzenleyici gerçek kontrolöre dosya, program veya hareket komutu göndermez.

## Girdi ve çözümleme

- Belge adı `A–Z`, `0–9`, `_` karakterlerinden oluşur, harfle başlar ve en fazla 24 karakterdir. `NAME.SRC` ve `NAME.DAT` adları aynı olmalıdır.
- SRC için ilk etkin satır `DEF NAME()`, son etkin satır `END` olmalıdır. Arada yalnızca `PTP POINT`, `LIN POINT`, `CIRC AUX, ENDPOINT` ve `WAIT SEC NUMBER` kabul edilir.
- DAT için ilk etkin satır `DEFDAT NAME`, son etkin satır `ENDDAT` olmalıdır. Arada yalnızca `DECL E6POS POINT={X n,Y n,Z n,A n,B n,C n}` kabul edilir. Her nokta adı tekildir. SRC'de başvurulan her nokta DAT içinde bulunmalıdır.
- Satır sonundaki `;` yorumdur. `LF`, `CRLF` ve `CR` satır sonları kabul edilir. Büyük/küçük harf komutlarda ayırt edilmez; belge ve nokta adları büyük harfe dönüştürülür.
- `WAIT SEC` aralığı 0–3600 saniyedir. Sanal zaman nanosaniye cinsinden tutulur. En fazla 500 komut ve her dosyada 100.000 karakter kabul edilir.
- Desteklenmeyen her etkin ifade dosya ve satır numarasıyla reddedilir. Geçersiz belge için sanal iz boş döner.
- Dosya içe alma kodlaması kullanıcı tarafından UTF-8 veya Windows-1252 olarak seçilir. UTF-8 bozuk baytlar sessizce dönüştürülmez. Otomatik kodlama tespiti yapılmaz. Metin yerel SQLite içinde saklanır.

## Sanal iz ve sınırlar

`studio:krl:preview:v1` sonucu `schemaVersion=1`, `mode=simulation`, `valid`, `errors`, `ast`, `trace` alanlarını taşır. AST komut ve nokta tanımlarının çözümlenmiş listesidir. `PTP`, `LIN` ve `CIRC` izde sembolik olaydır. Bu komutlar süre, yörünge veya robot duruşu üretmez. Yalnızca `WAIT SEC` sanal saati ilerletir. Nokta sayıları ham kaynak sabitleridir ve koordinat çerçevesi ya da fiziksel poz olarak yorumlanmaz. Her iz olayında `physicalMotion=false` bulunur.

## Sürümleme ve IPC

SQLite metadata şeması sürüm 3'tür. Önceki sürüm 1 ve 2 verileri açılışta sürüm 3'e taşınır. `krl_revisions` tablosunda `(name, version)` tekil anahtardır. Kaydetme yalnızca geçerli belgeyi kabul eder ve `expectedVersion` ile eşzamanlı düzenleme çatışmasını reddeder. Eski sürüm geri alındığında mevcut sürümün üzerine yazılmaz; sonraki kayıt yeni bir sürüm oluşturur. Diff, seçilen kayıtlı sürüm ile açık düzenleyici metnini karşılaştırır.

Yalnızca uygulamanın ana çerçevesinden gelen sürümlü IPC çağrıları kabul edilir. `list`, `versions`, `get`, `save` ve `preview` çağrıları bulunur. Bu arayüzde gerçek kontrolör adresi, dosya yükleme veya hareket çağrısı yoktur. Ağ envanteri ve altı robot sınırı Faz 03 sözleşmesiyle devam eder.

Örnek eşlenmiş dosyalar [DEMO.SRC](../scenarios/krl/DEMO.SRC) ve [DEMO.DAT](../scenarios/krl/DEMO.DAT) içindedir.
