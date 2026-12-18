# Faz 11 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows | Electron 39.8.10 | GNU C++ 16.2.0

**Karar:** Sabit kaynaklı referans URDF üzerinde sanal PTP/LIN/CIRC planlama ve ortak süre hesaplama yazılım testleri **PASS**. Gerçek KRC2/KRC4 bağlantısı, hareketi, altı robot senkronu ve çarpışma güvenliği **BLOCKED, saha doğrulaması**. Kullanıcının masaüstü deneyi **PENDING**. Faz 11'in simülasyon teslimatı çalışır; robot hareket yeteneği olarak kabul edilmez. [Sözleşme](../docs/FAZ-11-YORUNGE.md) ayrıntıları verir.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Temiz CMake yapılandırma ve derleme | Çekirdek ve test ikilileri yeni dizinde oluşur | GNU C++ 16.2.0, 9/9 derleme adımı | PASS | [Yapılandırma](FAZ-11-core-config.txt), [derleme](FAZ-11-core-build.txt) |
| Temiz CTest | Önceki çekirdek sözleşmeleri sürer | 4/4 geçti | PASS | [CTest](FAZ-11-ctest.txt) |
| 6 yollu fixture, 21 örnek/yol | PTP/LIN/CIRC sırası, aynı ilk ve son zaman, uç nokta ve model özeti doğru | `PTP/LIN/CIRC/PTP/LIN/CIRC`; ilk 0, son 1.681701038 s; R01 A1 son 0.25 rad; 21'er örnek | PASS | [Python testleri](FAZ-11-planning-unit.txt), [hesap izi](FAZ-11-trial.json) |
| 6 yolun asgari süresi | Ortak süre en uzun asgari süredir; tüm yollar yeniden zamanlanır | R03 ve R06 1.681701038 s ile en uzun; altısı da aynı ortak sürede bitti | PASS | [Python testleri](FAZ-11-planning-unit.txt), [hesap izi](FAZ-11-trial.json) |
| R02 LIN ve R03/R06 CIRC hedefleri | LIN noktaları doğru üzerinde; CIRC ara hedefi ve yay uzunluğu doğru | LIN çapraz çarpım normu <1e-12; iki CIRC orta hedefi ara noktaya eşit; R03 yay uzunluğu π×0.01 m | PASS | [Python testleri](FAZ-11-planning-unit.txt) |
| PTP eklem ve LIN/CIRC TCP sınırları | İlan edilen alandaki analitik hız/ivme/jerk üst sınırları fixture sınırlarını aşmaz | Her yolun üç üst sınırı kendi alanındaki üç eşikten küçük/eşit; PTP `jointDynamicsCertified=true`, LIN/CIRC `false` | PASS | [Python testleri](FAZ-11-planning-unit.txt), [hesap izi](FAZ-11-trial.json) |
| 2 s istek, ardından 1 s istek | 2 s kabul ve ortak bitiş; kısa 1 s ret | 2.000000000 s tüm yol sonu; 1 s `duration_below_limit` | PASS | [Python testleri](FAZ-11-planning-unit.txt), [Vitest](FAZ-11-vitest.txt), [Electron](FAZ-11-electron.txt) |
| 10 rad eklem hedefi, 10 m TCP hedefi | Pozisyon limiti ve açık menzil dışı hedef reddedilir | `joint_limit_exceeded`, `unreachable_target` | PASS | [Python testleri](FAZ-11-planning-unit.txt) |
| Ara nokta=bitiş CIRC; IK dönüşünde 0.5 rad örnek sıçraması | Bozuk çember ve örnek eklem süreksizliği reddedilir | `degenerate_circle`, `joint_sample_discontinuity` | PASS | [Python testleri](FAZ-11-planning-unit.txt) |
| Bozuk model özeti; sürüm 2, 7 robot, `move`, fazla `host` alanı | Yanlış model veya izin listesi dışı istek reddedilir | `reference_model_hash_mismatch` ve diğerleri ValueError; masaüstünde 7 robot/yazma alanı ret | PASS | [Python testleri](FAZ-11-planning-unit.txt), [Vitest](FAZ-11-vitest.txt), [Electron](FAZ-11-electron.txt) |
| Aynı fixture iki kez | Tam hesap çıktısı deterministik | Yanıtlar derin eşit | PASS | [Python testleri](FAZ-11-planning-unit.txt) |
| Electron Yörünge sekmesi, 6 yol ve R03 orta örnek | 6 yol/6 örnek satırı, 3B önizleme; CIRC ara hedefi görünür | 6+6 satır; R03 hedef X=0.9141 m, Y=−0.0838 m; iskelet örnek eklem dizisiyle eşleşti | PASS | [Electron](FAZ-11-electron.txt), [altı yol](FAZ-11-six-paths.png), [iskelet](FAZ-11-reference-skeleton.png) |
| Yörünge sekmesini gizleyip açma; 1/3 robot deneyi | Gizliyken WebGL canvas temiz; dönüşte seçim korunur; 1/3/6 sınırı çalışır | Gizli canvas sayısı 0; görünüm ve R03 seçimi korundu; 1 ve 3 satır doğrulandı | PASS | [Electron](FAZ-11-electron.txt) |
| Dokuz sekme, klavye ve dar pencere; faz 03–10 akışı | Tek görünür bölüm; önceki özellikler çalışır | 9 sekme, 1 görünür bölüm; önceki masaüstü senaryoları PASS; sayfa hatası 0, TCP test sunucusu uygulama baytı 0 | PASS | [Electron](FAZ-11-electron.txt) |
| TypeScript/Vite üretim paketi | Yeni sekme ve IPC paketlenir | Derleme geçti; büyük JS paket uyarısı var | PASS, uyarılı | [Derleme](FAZ-11-build.txt) |
| Faz 07–08 Python regresyonu | 12 kinematik ve 3 fizik testi geçer | 12/12 + 3/3 geçti | PASS | [Kinematik](FAZ-11-kinematics-regression.txt), [fizik](FAZ-11-physics-regression.txt) |
| Tüm masaüstü birim testleri | Eski ve yeni testler birlikte geçer | 14 dosya, 58 test geçti | PASS | [Vitest](FAZ-11-vitest.txt) |
| Gerçek robotta altı hareketin senkronu, TCP ve PROFINET uygulama iletişimi | Kontrolör protokolüyle ölçülmüş hazır, başlangıç, takip ve hata izleri | Sahadaki model/KSS/opsiyon/protokol/ölçüm verisi bulunmuyor; yazma yolu uygulanmadı | BLOCKED, saha doğrulaması | [Teknik sınır](../docs/FAZ-11-YORUNGE.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki ekran akışı kullanıcı tarafından gözlenir | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

Hesap izindeki en büyük örnek TCP konum hatası `9.624254508606182e-8 m`; en büyük ardışık örnek eklem farkı `0.02511128526304196 rad` (ret eşiği 0.25 rad). Bunlar **21 örneğin** değerleridir; aradaki konum/takip hatası veya gerçek robot doğruluğu değildir. İlk taslakta Python test sözdizimi ve fixture özeti yazımı düzeltilmiş, son testler yeniden çalıştırılmıştır.

## Kullanıcı masaüstü deneyi

1. Önce eski Studio penceresini kapatın; [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 11 · EN FAZLA 6 ROBOT` ve dokuzuncu **Yörünge** sekmesi görünmeli.
2. **Yörünge** sekmesinde `6` referans kol ve `Sınırlardan hesapla` seçip **Yolları planla** düğmesine basın. Altı satır `PTP, LIN, CIRC, PTP, LIN, CIRC` olmalı. Ortak süre ekranda `1.682 s` (tam değer `1.681701038 s`), örnek sayısı `21` görünmeli.
3. 3B önizlemede `R03 · CIRC` seçin. Zaman sürgüsünü orta noktaya (10/20) getirin. R03 hedef TCP satırında X `0.9141 m`, Y `-0.0838 m` beklenir. **Referans eklem iskeleti** görünümüne geçip eklem çizgilerini görün. Bu sahadaki gerçek robotun görüntüsü değildir.
4. **Robotlar** sekmesine geçip **Yörünge** sekmesine dönün. R03 ve görünüm seçimi korunmalı; 3B tuval geri gelmeli.
5. `1 s · kısa, ret deneyi` seçip tekrar planlayın. `duration_below_limit` hatası görünmeli; önceki tablo kaldırılmalı. Sonra `2 s` seçin: ortak süre `2.000 s` olmalı. `3` veya `1` referans kol seçip yeniden çalıştırınca satır sayısı seçime uymalı.

Bu deneyde IP girmeye veya robota bağlanmaya gerek yoktur. Gerçek kontrolörün TCP portunun erişilebilir olması da bu yörüngelerin robota iletildiğini göstermez. Beklenmeyen ekran veya hata varsa görüntüyü paylaşın; sonucu raporda güncelleyelim. Faz 12'ye geçmeden önce kullanıcı deneyi/onayı beklenir.
