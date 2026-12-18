# Faz 08 ayrıntılı test raporu

15 Aralık 2026 | Windows | Python 3.12.16 | Pinocchio 4.1.0 | Eigen 5.0.1 | MuJoCo 3.6.0 | Three.js 0.187.0 | Electron 39.8.10

**Karar:** Kaynaklı referans model için Faz 08 yazılım testleri **PASS**. Robot başına ayrı eklem örneklerinin 0/1/2 s zamanlarıyla 3B poz ve MuJoCo örneğine eşlenmesi test edildi. Gerçek R01–R06 eklem telemetrisi, geometrisi ve dinamiği **BLOCKED, saha doğrulaması**; bu sonuçlar fiziksel hücreyi doğrulamaz. Kullanıcı masaüstü deneyi bekleniyor; bu rapordan sonra Faz 09 yazılım çalışmasına geçildi.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Kilitli `pixi install` ve `pnpm install --frozen-lockfile` | MuJoCo/Three.js dahil bağımlılıklar tutarlı kurulur | MuJoCo 3.6.0, Pinocchio 4.1.0, Eigen 5.0.1; pnpm değişiklik istemedi | PASS | [Pixi](FAZ-08-pixi.txt), [pnpm](FAZ-08-pnpm.txt) |
| Temiz `core/build-phase08-clean` CMake yapılandırma/derleme | C++ çekirdek ve test ikilileri oluşur | 9/9 derleme adımı geçti | PASS | [Yapılandırma](FAZ-08-core-config.txt), [derleme](FAZ-08-core-build.txt) |
| Temiz CTest | Eski çekirdek ve Eigen testleri korunur | 4/4 geçti | PASS | [CTest](FAZ-08-ctest.txt) |
| Referans URDF ve yerleşim SHA-256 | Beklenen kaynaklar kabul; değişen dosya reddedilir | Model/layout karmaları doğrulandı; yanlış layout reddedildi | PASS | [12 kinematik testi](FAZ-08-kinematics-tests.txt), [iz](FAZ-08-scene-protocol.txt) |
| 1/3/6 referans kol, sıfır eklem | Yanıtta aynı sayıda robot, her birinde 8 zincir noktası ve girdi eklemleri | 1/3/6 geçti; R01 TCP `(0.42,0,0.435)` m | PASS | [Kinematik testleri](FAZ-08-kinematics-tests.txt), [sahne izi](FAZ-08-scene-protocol.txt) |
| A1=90° referans eklemi | URDF negatif Z eksen yönüne göre R01 TCP `(1.4,0.98,0.435)` m | Python ve Electron kontrolleri beklenen değeri verdi | PASS | [Kinematik testleri](FAZ-08-kinematics-tests.txt), [Electron](FAZ-08-electron.txt) |
| `robotCount=0,7,24` | En fazla 6 sınırı korunur; 24 robot eski hedefi reddedilir | Python/IPC/uygulama 7 ve 24'ü reddetti; UI seçenekleri 1–6 | PASS | [Kinematik testleri](FAZ-08-kinematics-tests.txt), [36 birim testi](FAZ-08-vitest.txt), [Electron](FAZ-08-electron.txt) |
| MuJoCo kutu başlangıcı, 200 × 10 ms | Fizik saati 0→2 s, Z 1 m'den zemindeki yaklaşık 0.05 m'ye iner, temas oluşur | 201 örnek; son Z `0.049892` m; 148 temaslı örnek; son 4 temas | PASS | [3 fizik testi](FAZ-08-physics-tests.txt), [fizik izi](FAZ-08-physics-protocol.txt) |
| Aynı 80 adımlık fizik isteği iki kez | Örnek dizileri aynı; değişmiş MJCF karması reddedilir | İki yanıt eşit; yanlış karma reddedildi | PASS | [Fizik testleri](FAZ-08-physics-tests.txt) |
| MuJoCo adımındaki konum ve zaman | Her örneğin konumu kendi `physicsTimeNs` damgasıyla uyumlu | `mj_forward` düzeltmesinden sonra ilk adım Z<1, zaman aralıkları 10.000.000 ns | PASS | [Fizik testleri](FAZ-08-physics-tests.txt), [kaynak](../core/physics/drop_fixture.py) |
| Three.js 6 kol, Z yukarı, 4 × 4 m görüntü zemini | Altı renkli referans iskelet, TCP işaretleri ve parça çizilir | Electron WebGL sahnesi açıldı; ekran görüntüsü alındı | PASS | [Ekran](FAZ-08-six-scene.png), [Electron](FAZ-08-electron.txt) |
| Fizik oynatma ve görüntü saati | 200 fizik adımı 2.00 s; bağımsız görüntü kare sayacı ilerler | UI son adım 200, fizik 2.00 s, 4 temas; son entegrasyon oturumunda 1290 görüntü karesi gözlendi | PASS, saat ayrımı | [Ekran](FAZ-08-six-scene.png), [Electron](FAZ-08-electron.txt) |
| Sabit 0/1/2 s referans eklem izi, R01 +90°, R02 −90°, R03 0° | Robot başına eklem ayrılır; 1 s örneği fizik adımı 100'e gider; R01 dünya TCP `(1.4,0.98,0.435)` m | 6 satırın A1 değerleri 90/−90/0; UI fizik 1.00 s/100. adım; R01 TCP beklenen değerde | PASS, referans yazılım eşleşmesi | [12 kinematik testi](FAZ-08-kinematics-tests.txt), [Electron](FAZ-08-electron.txt), [ekran](FAZ-08-joint-trace.png) |
| Sabit iz SHA-256, robot başına eksik eklem dizisi, yabancı IPC isteği | Sabit iz okunur; eksik dizi ve fazladan alan reddedilir | İz karması doğrulandı; eksik dizi ve yabancı istek reddedildi | PASS | [36 birim testi](FAZ-08-vitest.txt), [Electron](FAZ-08-electron.txt) |
| Sahte `move`, fazla alan, 301 fizik adımı, yabancı IPC çerçevesi | Sınır reddeder | Python, Vitest ve Electron ret denemeleri geçti | PASS | [Fizik testleri](FAZ-08-physics-tests.txt), [Vitest](FAZ-08-vitest.txt), [Electron](FAZ-08-electron.txt) |
| TypeScript/Vite üretim derlemesi | Three.js paneli paketlenir | Derleme geçti; 3.65 MB ana JS boyut uyarısı | PASS | [Derleme](FAZ-08-build.txt) |
| Faz 03–07 regresyonu: 1/3/6 paneller, ağ envanteri, TCP yoklama, KRL, katalog, telemetri, FK/IK | Eski işlevler sürer, TCP yoklama uygulama verisi göndermez | Electron entegrasyonu geçti; TCP test sunucusu 0 uygulama baytı aldı; sayfa hatası yok | PASS | [Electron](FAZ-08-electron.txt) |
| Faz 06 telemetri örneklerini gerçek eklem açısı gibi kullanmama | `null` eksen alanları 3B hareket üretmez; referans izin kaynağı ayrı gösterilir | Faz 06 alanları `null` kaldı; 3B iz `illustrative_joint_samples` olarak etiketli | PASS, kaynak ayrımı | [Faz 06 sözleşmesi](../docs/FAZ-06-SOZLESME.md), [Electron](FAZ-08-electron.txt) |
| Gerçek R01–R06 eklem telemetrisiyle 3B TCP eşleşmesi | Belgeli veri servisi, gerçek eklem örnekleri, model ve bağımsız TCP karşılaştırması | Kontrolör servis belgesi ve ölçülmüş eklem/TCP verisi yok | BLOCKED, saha doğrulaması | [Faz 08 sözleşmesi](../docs/FAZ-08-DIJITAL-IKIZ.md) |
| Gerçek altı robotun gövde dinamiği/teması ve hücre geometrisi | Model, MADA, baz/takım, inertial/mesh ve saha karşılaştırması | Gerekli veriler yok; iskelet örnek model, MuJoCo yalnız parça | BLOCKED, saha doğrulaması | [Sözleşme](../docs/FAZ-08-DIJITAL-IKIZ.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki gözlemleri kullanıcı teyit eder | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

24 robot görsel performans satırı, kullanıcının **en fazla 6 robot** talebiyle değişmiştir; 24 robot senaryosu kabul edilmez. Kaydedilen 1290 görüntü karesi tek entegrasyon oturumunun toplamıdır, kararlı FPS veya gerçek zamanlı performans garantisi değildir. Altı robot performans dağılımı Faz 16'nın ölçüm konusudur.

## Kullanıcı deneyi

Güncel uygulama üst başlığı artık **Faz 10** gösterir; Faz 08 ekranı üstteki **3B hücre** sekmesinde bulunur. Aşağıdaki Faz 08 örnek sonuçları değişmedi.

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte **3B hücre** sekmesini açın; içeride **Faz 08 · 3B referans hücre** başlığını görün.
2. Altı renkli iskeleti ve ortadaki turuncu parçayı görün. Fareyle döndürüp yakınlaştırın. Başlangıçta fizik saati 0.00 s olmalı.
3. **Düşüşü oynat**: turuncu parça zemine inip fizik saati 2.00 s olmalı; temas sayısı 4 görünmeli. Görüntü saati ve çizilen kare ayrı ilerler.
4. Kol sayısını `3`, A1 açısını `90` yapıp **Sahneyi hesapla**; üç iskelet kalmalı ve kol yönleri değişmeli. `1` ile yineleyin.
5. Kol sayısını `6` yapın, **Referans eklem izini yükle** düğmesine basın ve `1 s · sıra 2` seçin. Tabloda R01 `90.0°`, R02 `-90.0°`, R03 `0.0°`; R01 `tool0` dünya konumu `1.400 / 0.980 / 0.435 m`, fizik saati `1.00 s` görünmeli.

Bu deney kaynaklı referans kinematiği, hazırlanmış eklem örnekleri ve örnek kutu fiziğidir. Sahadaki KRC2/KRC4 robotlara bağlantı, doğrulanmış gövde dinamiği veya koordineli hareket içermez. Beklenmeyen sonucu paylaşırsanız rapor ve uygulama düzeltilir.
