# Faz 12 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows | Electron 39.8.10 | GNU C++ 16.2.0

**Karar:** Örnek dünya/parça/baz/TCP dönüşüm zincirinin iki ve altı sanal robotta hesaplanması **PASS**. Gerçek baz/takım/parça kalibrasyonu, kontrolör protokolü ve altı fiziksel robotun birlikte hareketi **BLOCKED, saha doğrulaması**. Kullanıcı masaüstü deneyi **PENDING**. [Teknik sözleşme](../docs/FAZ-12-GEOMETRI.md) bu ayrımı tanımlar.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Analitik basit çerçeve: parça `(1,2,0)`, baz `(1,1,0)`, ikisi 90° yaw; kavrama `(1,0,0)`, 90° yaw | Baz hedef öteleme `(2,0,0)`, yönelim 90° yaw | Matris/öteleme `1e-12` toleransında eşleşti | PASS | [Python testleri](FAZ-12-planning-unit.txt) |
| Sabit fixture, önce 2 robot | R01–R02 baz TCP hedefi ve dünya hedefi doğru; IK artığı küçük | 2 robot; her biri `1e-7 m` ve `1e-7 rad` altında | PASS | [Python testleri](FAZ-12-planning-unit.txt), [hesap izi](FAZ-12-trial.json), [Electron](FAZ-12-electron.txt) |
| Sabit fixture, sonra 6 farklı baz ve kavrama yönelimi | `inverse(W_T_Bᵢ) × W_T_P × P_T_TCPᵢ` bağımsız NumPy matris hesabıyla eşleşir | 6 dünya ötelemesi, baz ötelemesi ve baz yönelim matrisi `1e-12` toleransında eşleşti; en büyük nominal konum artığı `1.396e-9 m` | PASS | [Python testleri](FAZ-12-planning-unit.txt), [hesap izi](FAZ-12-trial.json) |
| R02 dünya X baz ötelemesi +0.005 m | Yalnız R02 TCP konum farkı yaklaşık 0.005 m; yönelim değişmez | R02 `0.00500000103979226 m`, `4.25e-10 rad`; diğerleri nominal değerinde | PASS | [Python testleri](FAZ-12-planning-unit.txt), [hesap izi](FAZ-12-trial.json), [tablo](FAZ-12-calibration-table.png) |
| R02 baz yaw +π/90 rad | Yönelim farkı 2°; konum farkı `2r sin(1°)` ile eşleşir | `0.034906584614629796 rad` ve `0.03200707930423339 m`; bağımsız yarıçap hesabıyla `1e-7 m` toleransında eşleşti | PASS | [Python testleri](FAZ-12-planning-unit.txt), [Electron](FAZ-12-electron.txt), [3B](FAZ-12-geometry-scene.png) |
| 10 m erişilemez kavrama, geçersiz dönme matrisi | IK erişilemezliği ve poz reddi | `ik_unreachable_R01`, `invalid_rotation` | PASS | [Python testleri](FAZ-12-planning-unit.txt) |
| Sürüm 2, `move`, 7 robot, fazla `host`, bilinmeyen kalibrasyon robotu, >5 cm ofset, yanlış yerleşim özeti | Tam sürümlü izin listesi ret verir | Tüm istekler reddedildi; bozulmuş gerçek yerleşim dosyası hash uyuşmazlığında reddedildi | PASS | [Python testleri](FAZ-12-planning-unit.txt), [Vitest](FAZ-12-vitest.txt) |
| Aynı altı robot isteği iki kez | Tam JSON sonuç deterministik | Yanıtlar derin eşit | PASS | [Python testleri](FAZ-12-planning-unit.txt), [Electron](FAZ-12-electron.txt) |
| IPC ana çerçeve, 2/6 izin listesi, ek `write` alanı | Yalnız sabit fixture deneyleri geçer | Yabancı çerçeve, ek alan, 7 robot reddedildi | PASS | [Vitest](FAZ-12-vitest.txt), [Electron](FAZ-12-electron.txt) |
| Electron Parça geometrisi sekmesi, 2→6, +5 mm ve +2° | Robot satırları, enjekte farklar ve 3B nokta/çizgiler görünür | 2→6 satır; R02 `5.000 mm`, `2.000°`, `32.007 mm`; 3B tuval oluştu | PASS | [Electron](FAZ-12-electron.txt), [ekran](FAZ-12-six-part.png), [tablo](FAZ-12-calibration-table.png), [3B](FAZ-12-geometry-scene.png) |
| Sekmeyi gizleyip geri açma | Gizliyken canvas yok, seçim korunur, dönüşte yeniden çizilir | Gizli canvas 0; `r02_yaw_2deg` seçimi ve yeni tuval doğrulandı | PASS | [Electron](FAZ-12-electron.txt) |
| Temiz CMake yapılandırma, derleme ve CTest | Önceki çekirdek sözleşmeleri sürer | 9/9 derleme, 4/4 CTest geçti | PASS | [Yapılandırma](FAZ-12-core-config.txt), [derleme](FAZ-12-core-build.txt), [CTest](FAZ-12-ctest.txt) |
| TypeScript/Vite üretim derlemesi | Onuncu sekme ve IPC paketlenir | Derleme geçti; büyük JS paket uyarısı | PASS, uyarılı | [Derleme](FAZ-12-build.txt) |
| Masaüstü birim ve önceki faz regresyonu | Geometri ve Faz 03–11 akışı sürer | 15 dosya/62 Vitest; 11/11 planlama, 12/12 kinematik, 3/3 fizik; Electron tam akışı geçti | PASS | [Vitest](FAZ-12-vitest.txt), [planlama](FAZ-12-planning-unit.txt), [kinematik](FAZ-12-kinematics-regression.txt), [fizik](FAZ-12-physics-regression.txt), [Electron](FAZ-12-electron.txt) |
| Gerçek robot baz/takım/parça ölçüleri ve birlikte hareket | Sahada ölçülen dönüşüm, takip ve eşzaman hataları | Gerçek saha verisi ve belgeli hareket arayüzü yok | BLOCKED, saha doğrulaması | [Sözleşme](../docs/FAZ-12-GEOMETRI.md) |
| Kullanıcı masaüstü deneyi | Aşağıdaki akış kullanıcı tarafından gözlenir | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

İlk test koşusunda değiştirilmiş beklenen yerleşim hash'i daha erken sözleşme reddi üretti; bozuk dosya testi olarak düzeltildi. İlk masaüstü koşularından birinde önceki KRL Monaco farkı hazır olmadan kapatılınca `no diff result available` sayfa hatası görüldü. Entegrasyon testine farkın hazır sinyalini bekleme eklendi; son iki tam Electron koşusu geçti. Hızlı kullanıcı kapatması davranışı ayrı açık konudur. Geometrik hesap için başarısız son test yoktur.

## Kullanıcı deneyi

1. Eski pencereyi kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile uygulamayı açın. Üstte `FAZ 12 · EN FAZLA 6 ROBOT`; onuncu **Parça geometrisi** sekmesi görünmeli.
2. Sekmede **2 kol · ilk deney**, **Hata yok** seçip **TCP hedeflerini hesapla** düğmesine basın. R01 ve R02 satırları ve bazdan hedefe çizgiler görünmeli; nominal hata yaklaşık `0.000001 mm`.
3. **6 kol** ve **R02 dünya X +5 mm** seçip yeniden hesaplayın. Altı satır görünmeli; R02 enjekte konum hatası `5.000 mm`, diğerleri `0.000 mm` olmalı.
4. **R02 baz açısı +2°** seçip yeniden hesaplayın. R02 konum hatası `32.007 mm`, yönelim hatası `2.000°` görünmeli. Bu değerler yalnız sabit örneğin geometrisindendir.
5. **Robotlar** sekmesine gidip geri dönün. Seçim ve çizim korunmalı. Tablonun altındaki **Çerçeve ayrıntısı** seçimiyle R01–R06 hedef baz TCP yönelim matrisini inceleyebilirsiniz.

Bu test için robot IP adresi girilmez; hiçbir robota hedef gönderilmez. Beklenmeyen ekranı veya hata mesajını paylaşırsanız rapor ve kod yeniden incelenecektir. Faz 13'e geçmeden önce bu masaüstü deneyi beklenir.
