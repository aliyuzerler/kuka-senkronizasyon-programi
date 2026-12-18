# Faz 05 ayrıntılı test raporu

15 Aralık 2026 | Windows | Node 24.24.0 | pnpm 11.25.0 | CMake 4.4.4 | GNU C++ 16.2.0 | Electron 39.8.10 | yauzl 3.3.2

**Karar:** Faz 05 yerel katalog yazılım testleri PASS. Kullanıcı uygulama deneyi bekleniyor. Gerçek KUKA yedeği ve imajı, KSS uyumu, kontrolöre geri yükleme ve gerçek haberleşme bu sonuçlarla doğrulanmaz.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| `pnpm install --frozen-lockfile` | Kilitli bağımlılıklar tutarlı | Kurulum değişiklik gerektirmedi | PASS | [Bağımlılıklar](FAZ-05-deps.txt) |
| Temiz CMake yapılandırma ve C++ derleme | Çekirdek ve test ikilileri oluşur | Yapılandırma ve 7/7 derleme adımı geçti | PASS | [Yapılandırma](FAZ-05-core-config.txt), [derleme](FAZ-05-core-build.txt) |
| Temiz yapı CTest sağlık, ret ve sanal kontrolör | 3 test geçer | 3/3 geçti | PASS | [CTest](FAZ-05-ctest.txt) |
| 1/3/6 sanal kontrolör protokol senaryoları ve hatalı istekler | Deterministik sonuç ve açık ret | Beş senaryo ve hata testleri geçti | PASS | [Protokol](FAZ-05-protocol.txt) |
| TypeScript ve Vite üretim derlemesi | UI paketi oluşur | Derleme geçti, 3.07 MB JS parçası için boyut uyarısı çıktı | PASS | [Derleme](FAZ-05-build.txt) |
| Sentetik ZIP içindeki iki dosya ve bilinmeyen DAT alanı | İki dosya için SHA-256; bilinmeyen alan ham değer ve `unknown` etiketiyle kalır | İki manifest girdisi ve `USER_UNKNOWN=42` görüldü | PASS | [25 birim testi](FAZ-05-unit.txt), [test kaynağı](../apps/desktop/src/catalog.test.ts) |
| Arşiv beklenen SHA-256 eşleşmesi ve uyuşmazlığı | Eşleşmede doğrulama bayrağı; uyuşmazlıkta ret | Her iki durum beklendiği gibi | PASS | [Birim testi](FAZ-05-unit.txt) |
| Bozuk ZIP ve `../a.txt` yoluna dönüştürülmüş ZIP | Katalog kaydı oluşmadan ret | Her ikisi reddedildi; mutlak yol ayrıca reddedildi | PASS | [Birim testi](FAZ-05-unit.txt), [test kaynağı](../apps/desktop/src/catalog.test.ts) |
| Beş baytlık sentetik imaj ve yanlış beklenen hash | Hash ve boyut hesaplanır, içerik yorumlanmaz; yanlış hash reddedilir | Boş girdi manifesti ve uyarı görüldü, yanlış hash reddedildi | PASS | [Birim testi](FAZ-05-unit.txt) |
| Faz 04 şema 3 KRL revizyonu → şema 4 | Önceki KRL verisi korunur; boş katalog açılır | Revizyon değişmeden okundu, katalog açıldı | PASS | [Birim testi](FAZ-05-unit.txt), [metadata test kaynağı](../apps/desktop/src/metadata.test.ts) |
| Aynı katalog grubunda iki arşiv, farklı kullanıcı KSS etiketi | Revizyon 1/2; farklı etiket ve değişen/eklenen/çıkarılan girdiler işaretlenir | v1/v2, KSS farkı ve üç fark türü görüldü | PASS | [Birim testi](FAZ-05-unit.txt) |
| Renderer IPC'den dosya yolu, R07, yanlış hash biçimi ve yabancı çerçeve | Hepsi reddedilir | Hepsi reddedildi | PASS | [Birim testi](FAZ-05-unit.txt), [IPC test kaynağı](../apps/desktop/src/ipc.test.ts) |
| Gerçek Electron akışında ZIP v1/v2, imaj, karşılaştırma | Seçim, katalog, ham alan, KSS uyarısı ve kalıcılık çalışır | UI akışı geçti; 3 kayıt çevrimdışı yeniden açıldı; sayfa hatası yok | PASS | [Electron testi](FAZ-05-electron.txt), [ekran](FAZ-05-catalog.png), [entegrasyon kaynağı](../apps/desktop/desktop-integration.cjs) |
| Kullanıcıya verilen sentetik ZIP'leri tarama | İki dosya ve 12→13 ham alan farkı | Her ZIP'te iki dosya, alan değerleri 12 ve 13 | PASS | [Örnek tarama](FAZ-05-samples.txt), [örnek açıklaması](../scenarios/archive/README.md) |
| Faz 04 KRL editörü ve Faz 03 ağ/panel regresyonu | KRL v3 geri alma, 1/3/6 panel, TCP yoklamasında 0 uygulama baytı | Elektron testinde geçti | PASS | [Electron testi](FAZ-05-electron.txt), [KRL ekranı](FAZ-05-krl-regression.png) |
| Faz 00 HTML prototipi ve 6 robot envanteri | 1/3/6 şematik senaryo ve çevrimdışı envanter çalışır | Geçti; uzak istek 0 | PASS | [HTML testi](FAZ-05-phase00.txt), [envanter testi](FAZ-05-inventory.txt) |
| Gerçek KRC2/KRC4 yedeği, gerçek MADA alanı ve imajın geri yüklenebilirliği | Belgeli kontrolör ve yedekle bağımsız karşılaştırma | Gerçek kontrolör/yedek verilmedi; geri yükleme işlevi yok | BLOCKED, saha doğrulaması | [Sözleşme sınırı](../docs/FAZ-05-SOZLESME.md) |
| Kullanıcının masaüstü denemesi | Sentetik ZIP farkı ve imaj kataloğu gözlemi | Gözlem henüz alınmadı | PENDING | Aşağıdaki deneme adımları |

`pnpm test` toplam 7 dosyada 25 testi geçti. Electron testi yerel geçici dosyalar kullandı; test sonunda kapatıldı ve silindi. ZIP girdileri diske çıkarılmadı. Büyük dosya sınırları kodda uygulanır fakat sınır değerli 20 GiB imaj ve 500 MiB açılmış ZIP yüküyle performans ölçümü yapılmadı.

## Kullanıcı deneyi

1. Eski pencere açıksa kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile uygulamayı açın. Üstte `FAZ 05 · EN FAZLA 6 ROBOT` görünmelidir. Aşağıdaki **Arşiv ve imaj kataloğu** bölümüne inin.
2. Katalog grubu `CELL_A`, KSS alanı `TEST-V1` olsun. **ZIP arşivi seç ve katalogla** ile [DEMO-V1.zip](../scenarios/archive/DEMO-V1.zip) dosyasını seçin. Manifestte iki dosya ve `UNKNOWN_TEST_FIELD=12` ham alanı görünmelidir.
3. KSS alanını `TEST-V2` yapıp [DEMO-V2.zip](../scenarios/archive/DEMO-V2.zip) dosyasını seçin. `CELL_A v2` oluşmalıdır. İncelenecek kayıt v2 iken karşılaştırılacak kayıt v1'i seçip **Sürümleri karşılaştır** düğmesine basın. KSS bilgisi farklı ve `MADA/CONFIG.DAT` değişmiş görünmelidir.
4. Katalog grubunu `IMAGE_A` yapın. **İmaj dosyası seç ve katalogla** ile [TEST-IMAGE.bin](../scenarios/archive/TEST-IMAGE.bin) dosyasını seçin. `5 B` ve imaj içeriğinin yorumlanmadığı uyarısı görünmelidir.
5. İsteğe bağlı hash reddini sınamak için beklenen SHA-256 alanına 64 sıfır yazıp aynı ZIP'i yeniden seçin. İçe alma reddedilmeli, yeni revizyon oluşmamalıdır.

Bu dosyalar sentetik test girdileridir. Gerçek KUKA arşivi veya açılabilir kontrolör imajı değildir. Deneme sonucunuz Faz 05 kullanıcı kabul kaydını tamamlayacaktır.
