# Faz 05 geliştirme raporu

15 Aralık 2026. [Faz 04 test raporunda](FAZ-04-TEST.md) sınırlı KRL Studio yazılım testleri PASS, kullanıcı deneyi beklemede. Kullanıcı devam edilmesini istedi. [Faz 05 planı](FAZ-05-PLAN.md) ve [sözleşme](../docs/FAZ-05-SOZLESME.md) kapsamında yerel salt okunur katalog eklendi.

## Uygulanan çalışma

- `apps/desktop/catalog.cjs` ZIP arşivini akış halinde okur. Girdi yolu, tekrar eden ad, sembolik bağ, boyut ve sayı sınırlarını denetler. Her girdinin CRC32 ve SHA-256 özetini hesaplar. ZIP içeriği diske çıkarılmaz.
- `.DAT` girdilerindeki basit atamalar ham metin olarak listelenir. Bilinmeyen alanlar `interpretation=unknown` etiketiyle korunur. KSS veya MADA semantiği bu modülde çözülmez.
- Aynı modül yerel imaj dosyasının hash ve boyutunu akış halinde hesaplar. İmaj içeriği açılmaz. İsteğe bağlı dış kaynaktan girilen SHA-256 ile eşleşme zorunludur.
- `apps/desktop/metadata.cjs` SQLite metadata şemasını sürüm 4'e yükseltir. Önceki ağ ve KRL verileri korunur. Aynı katalog grubuna her yeni içe alma yeni revizyon olarak yazılır. Veritabanı dosya baytlarını ve mutlak dosya yolunu saklamaz.
- `apps/desktop/main.cjs`, `ipc.cjs`, `preload.cjs` yerel dosya seçme penceresini ve üç sürümlü katalog IPC çağrısını ekler. Renderer dosya yolu gönderemez. Katalogda geri yükleme veya kontrolöre yazma çağrısı yoktur.
- `apps/desktop/src/ArtifactCatalog.tsx` robot yuvası R01–R06, kullanıcı girdiği kontrolör ve KSS bilgisi, ZIP/imaj seçimi, hesaplanan manifest, ham DAT alanları ve iki sürüm farkını gösterir. `scenarios/archive` altında KUKA yedeği olmayan sentetik deneme dosyaları oluşturuldu.

## Bağımlılık ve teknik seçim

`pnpm add yauzl@3.3.2` ZIP okuma, `pnpm add -D yazl@3.3.1` sentetik test ZIP'leri üretmek için çalıştırıldı. ZIP okuma `lazyEntries`, `validateEntrySizes` ve `strictFileNames` seçenekleriyle yapılır. Bu seçeneklerin davranışı [yauzl belgelerinde](https://github.com/MethodWhite/yauzl/blob/main/README.md) açıklanır. Uygulama ayrıca kendi yol, boyut ve CRC32 denetimini yapar. Sınırlar [sözleşmede](../docs/FAZ-05-SOZLESME.md) kaydedildi; bunlar KUKA üretici sınırı değildir.

KSS sürümü, kontrolör ailesi ve robot yuvası kullanıcı girdisidir. İki kaydın farklı KSS etiketleri taşıması geri yükleme uyumsuzluğu hükmü değil, karşılaştırma uyarısıdır. Beklenen hash girilmezse yalnızca hesaplanan özet gösterilir ve dış kaynaktan doğrulanmış denmez.

## Derleme ve test

`pnpm install --frozen-lockfile`, `pnpm run build`, `pnpm test`, temiz `cmake -S core -B core/build-phase05-clean -G Ninja`, derleme, `ctest`, çekirdek protokol testi, Electron entegrasyonu ve eski HTML regresyonları çalıştırıldı. Sonuçlar [ayrıntılı test raporunda](FAZ-05-TEST.md) bulunur. Electron testindeki dosya seçme penceresi geçici sentetik dosyalara yönlendirildi. Gerçek robot ağına bağlanılmadı.

## Açık konular

Gerçek KRC2/KRC4 yedeklerinin ZIP biçimi, dizin yapısı, MADA alanları, kodlaması ve sürüm eşleştirme kuralları kontrolör ve resmi belgeyle doğrulanmadı. İmajın açılabilirliği veya geri yüklenebilirliği test edilmedi. 20 GiB imaj ve sınır değerli büyük ZIP dosyalarıyla yük testi yapılmadı. Monaco'nun 3.07 MB ana JavaScript parçası için Vite boyut uyarısı sürer. Kullanıcı Faz 05 uygulama deneyi bekleniyor.

Faz 04 ekran görüntüsü Faz 05 entegrasyon testi tarafından üzerine yazıldığı fark edilince fazı yanlış gösteren görsel Faz 04 test raporundan çıkarıldı. Güncel KRL regresyon görseli `FAZ-05-krl-regression.png` olarak ayrıldı; Faz 04 test logu korundu.

## Değişen dosyalar

`apps/desktop/catalog.cjs`, `metadata.cjs`, `main.cjs`, `ipc.cjs`, `preload.cjs`, `package.json`, `pnpm-lock.yaml`, `desktop-integration.cjs`, `create-sample-archives.cjs`, `src/ArtifactCatalog.tsx`, `src/main.tsx`, `src/style.css`, `src/catalog.test.ts`, `src/metadata.test.ts`, `src/ipc.test.ts`, `docs/FAZ-05-SOZLESME.md`, `scenarios/archive/README.md`, `scenarios/archive/DEMO-V1.zip`, `DEMO-V2.zip`, `TEST-IMAGE.bin`, `README.md`, `reports/FAZ-05-*` ve Faz 04 test raporundaki görsel kanıt düzeltmesi.
