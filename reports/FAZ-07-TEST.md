# Faz 07 ayrıntılı test raporu

15 Aralık 2026 | Windows | Python 3.12.16 | Pinocchio 4.1.0 | Eigen 5.0.1 | CMake 4.4.4 | GNU C++ 16.2.0 | Electron 39.8.10

**Karar:** Kaynaklı **referans model için Faz 07 yazılım testleri PASS**. Kullanıcı masaüstü deneyi bekleniyor. Gerçek R01–R06 robotlarının mekanik verileri ve saha poz karşılaştırması **BLOCKED**; bu rapor onlara ait kinematik doğrulama değildir. Faz 08'e geçilmedi.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| `pixi install`, kilitli Windows ortamı | Pinocchio, Eigen, Python yüklenir | Pinocchio 4.1.0, Eigen 5.0.1, Python 3.12.16 kuruldu | PASS | [Bağımlılıklar](FAZ-07-deps.txt) |
| Boş `core/build-phase07-clean` klasöründe CMake yapılandırma ve derleme | C++ çekirdek ve Eigen test ikilisi oluşur | 9/9 derleme adımı geçti | PASS | [Yapılandırma](FAZ-07-core-config.txt), [derleme](FAZ-07-core-build.txt) |
| Temiz yapı CTest | Önceki 3 test ve Eigen çerçeve testi geçer | 4/4 geçti | PASS | [CTest](FAZ-07-ctest.txt) |
| URDF SHA-256 ve altı eklem adı | Sabit dosya kabul edilir; değiştirilmiş karma reddedilir | Karma `0162e3…48c520`, `joint_a1`–`joint_a6`; yanlış karma reddedildi | PASS | [Python testleri](FAZ-07-python-tests.txt), [kaynak](../models/reference/README.md) |
| `q=[0,0,0,0,0,0]`, kaynak URDF bağlantı ötelemeleri | `base_link→tool0`: `(0.980,0,0.435)` m; yönelim `Ry(90°)` | `(0.980,0,0.435)` m; matris beklenenle `1e-10` içinde | PASS | [Python testleri](FAZ-07-python-tests.txt), [CLI çıktı](FAZ-07-protocol.txt), [bağımsız Eigen](../core/tests/eigen_reference_tests.cpp) |
| `A1=90°`, diğerleri 0 | Negatif Z eksen yönüyle `(0,-0.980,0.435)` m | Masaüstü ve Python testi aynı sonucu verdi | PASS | [Ekran](FAZ-07-kinematics.png), [Electron](FAZ-07-electron.txt), [Python](FAZ-07-python-tests.txt) |
| `q=[0.2,-0.4,0.7,0.1,0.5,-0.3]`, yakın IK tohumu | FK hedefi yeniden bulunur; SE(3) artık `<1e-7` | 3 yinelemede çözüm; artık `8.29e-9`, eksen farkı `<1e-5` rad | PASS | [Python testleri](FAZ-07-python-tests.txt), [sayısal çıktı](FAZ-07-numeric.txt) |
| 10 m X konumunda hedef | Kaynak URDF'den hesaplanan koruyucu erişim sınırı aşılır | Mesafe 10 m, üst sınır 1.415 m, `unreachable` | PASS | [CLI çıktı](FAZ-07-protocol.txt), [Python testleri](FAZ-07-python-tests.txt) |
| `A1=4 rad` ve bozuk dönme matrisi | Eklem limiti ve dönme doğrulaması girdileri reddeder | `joint_limit_exceeded` ve `invalid_rotation` | PASS | [Python testleri](FAZ-07-python-tests.txt) |
| Sıfır poz ile genel poz Jacobian'ları | Sıfır poz eşik altında; genel poz eşik üstünde | `σmin=1.775e-28` ve `0.10696`; boole değerleri beklenen gibi | PASS | [Python testleri](FAZ-07-python-tests.txt), [CLI çıktı](FAZ-07-protocol.txt), [sayısal çıktı](FAZ-07-numeric.txt) |
| `worldToBase=(1,2,3)` m ve birim dönme | Dünya TCP `(1.980,2,3.435)` m; baz TCP değişmez | Beklenen değerler `1e-12` içinde | PASS | [Python testleri](FAZ-07-python-tests.txt), [Eigen testi](FAZ-07-ctest.txt) |
| `90°` derece→radyan; protokol birimleri | π/2 rad; yanıt metre/radyan etiketli | Değer ve sözleşme doğrulandı | PASS | [Python testleri](FAZ-07-python-tests.txt), [sözleşme](../docs/FAZ-07-KINEMATIK.md) |
| IPC'ye sahte model, `move`, dosya yolu, `robotCount:7`, yabancı çerçeve | İstek kabul edilmez | 2 yeni Vitest sınır testi ve Electron ret deneyi geçti | PASS | [32 birim testi](FAZ-07-vitest.txt), [Electron](FAZ-07-electron.txt) |
| React/TypeScript/Vite üretim derlemesi | Deney paneli derlenir | Derleme geçti; 3.08 MB ana paket için boyut uyarısı | PASS | [Derleme](FAZ-07-build.txt) |
| Electron'da FK, IK, tekillik, 90° referans pozu | Referans kimliği görünür; hesaplar sonuç üretir | Hepsi geçti; ekranda model karma ve sayısal konum görüldü | PASS | [Electron](FAZ-07-electron.txt), [ekran](FAZ-07-kinematics.png) |
| Önceki fazların 1/3/6 panel, KRL, katalog, telemetri, ağ envanteri ve TCP salt yoklama senaryoları | Davranış sürer; fiziksel alanlar uydurulmaz | Entegrasyon geçti; TCP test sunucusu 0 uygulama baytı aldı; sayfa hatası yok | PASS | [Electron](FAZ-07-electron.txt) |
| Gerçek R01–R06 robotlarına ait FK/IK ve kontrolör karşılaştırması | Tam mekanik model, baz/takım ve bağımsız saha pozlarıyla karşılaştırma | Robot kol modelleri ve saha ölçüleri verilmedi | BLOCKED, saha uygulanabilirliği | [Kapsam](../docs/FAZ-07-KINEMATIK.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki gözlemleri kullanıcı teyit eder | Kullanıcı gözlemi henüz alınmadı | PENDING | Aşağıdaki adımlar |

`pinocchio` ve Eigen testleri yalnız kinematik zinciri sınar. URDF'deki görsel mesh yolları bu depoda yok; görsel/çarpışma doğrulaması yapılmadı. Tekillik eşiği karışık metre/radyan Jacobian üzerinde sayısal göstergedir. Yerel IK çözücüsünün başarısızlığı genel erişilemezlik kanıtı olarak sunulmaz. Gerçek robot hareketi veya yazma işlemi yapılmadı.

## Kullanıcı deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 07 · EN FAZLA 6 ROBOT` görünmeli. Sayfanın sonundaki **Faz 07 · Model tabanlı kinematik** bölümüne inin.
2. A1–A6 girişleri `0` iken **İleri kinematik hesapla**: X `0.980000 m`, Y `0.000000 m`, Z `0.435000 m` ve **Sayısal tekillik eşiğinde** görünmeli.
3. **Aynı hedef için ters kinematik çöz**: **Çözüm bulundu** ve küçük bir artık normu görünmeli.
4. A1'i `90` yapıp tekrar FK hesaplayın: X `0.000000 m`, Y `-0.980000 m`, Z `0.435000 m` olmalı. Bu ekran yalnız referans KR 6 R900 sixx matematik modelini gösterir.

Bu deneme gerçek KRC2/KRC4 bağlantısı, altı robotun ortak hareketi veya fizik simülasyonu değildir. Beklenmeyen sayıları veya hatayı paylaşırsanız raporu düzelteceğim.
