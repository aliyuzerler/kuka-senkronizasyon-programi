# Robot simgeli masaüstü kısayolu — uygulama ve test raporu

17 Aralık 2026. **Sonuç:** Robot simgeli masaüstü ve Başlat menüsü kısayolları oluşturuldu; kurulu uygulama testi **PASS**. Kullanıcının simgeye çift tıklayarak görsel değerlendirmesi **PENDING**. Bu çalışma Faz 19 simülasyon dağıtımına masaüstü kısayolu ekler. Gerçek KRC2/KRC4 bağlantı, PROFINET IO, hareket ve robota yazma kapsamı değişmedi.

## Yapılan değişiklikler

| Alan | Dosya | Sonuç |
|---|---|---|
| Robot görseli | [PNG](../release/assets/robot-studio.png), [Windows ICO](../release/assets/robot-studio.ico), [ikon dönüştürme betiği](../release/make_icon.ps1) | Şeffaf zeminli lacivert/turkuaz endüstriyel robot kolu; ICO içinde 256, 128, 64, 48, 32, 16 piksel sürümleri |
| Kurulum ve kaldırma | [Install-Studio.ps1](../release/Install-Studio.ps1), [Uninstall-Studio.ps1](../release/Uninstall-Studio.ps1) | Masaüstü ve Başlat menüsü kısayolları ikonu kullanır; kaldırma yalnız kurulan başlatıcıya işaret eden kısayolları siler |
| Uygulama penceresi | [main.cjs](../apps/desktop/main.cjs) | Electron penceresine aynı ICO verildi |
| Paket ve kılavuz | [build_bundle.py](../release/build_bundle.py), [verify_bundle.py](../release/verify_bundle.py), [kılavuz](../docs/FAZ-19-KULLANIM.md), [sürüm notları](../docs/FAZ-19-SURUM-NOTLARI.md) | `r6` paketinde PNG/ICO ve kritik dosya hash'leri; varsayılan kurulum `%LOCALAPPDATA%\MultiRobotStudio\app` |

Görsel, yerleşik `image_gen` ile şu istemden oluşturuldu: küçük Windows simgesinde okunabilir, şeffaf zeminde tek bir altı eksenli endüstriyel robot kolu; lacivert gövde ve turkuaz/siyan vurgular; yazı, logo ve ek nesne yok. ICO dönüştürmesi, PNG görünümünü altı Windows ikon boyutuna taşır.

Varsayılan kurulum hedefi `app` alt dizini oldu; bu bilgisayarda `%LOCALAPPDATA%\MultiRobotStudio\tools` zaten bulunuyordu. Kurulum bu mevcut klasörü değiştirmemeli. Gerçek kullanıcı verisiyle ilgili silme yapılmadı.

## Test matrisi

| Girdi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Üretilen PNG ve ICO | PNG RGBA/şeffaf; ICO altı boyutlu ve Windows tarafından okunur | PNG 1254×1254 RGBA; ICO altı boyutlu, `System.Drawing.Icon` ile açıldı; 48 px önizleme incelendi | PASS | [PNG](../release/assets/robot-studio.png), [ICO](../release/assets/robot-studio.ico), [48 px önizleme](MASAUSTU-SIMGE-48.png) |
| Ayrı `%LOCALAPPDATA%` test dizinine kurulum | Masaüstü ve Başlat kısayolları kurulu `START-STUDIO.cmd` ve ICO'ya işaret eder | Her iki kısayolun hedefi ve `IconLocation` doğrulandı | PASS | [Kısayol testi](MASAUSTU-SIMGE-shortcut-test.txt), [test kodu](../release/test_shortcut.py) |
| İzole kurulumu kaldırma | Her iki kısayol ve test kurulumu kalkar | Kısayollar ve test klasörü kaldırıldı | PASS | [Kısayol testi](MASAUSTU-SIMGE-shortcut-test.txt) |
| `r6` ZIP ve SHA-256 | ZIP hash, CRC, manifest ve ikon dosyası hash'leri eşleşir | SHA-256 `b3ca2f0351f300053a6628018ef438b1a06c0fd408135bddfd5f02168329fe18`; 624.021.438 bayt; 49.572 giriş ve 103 SBOM bileşeni doğrulandı | PASS | [Paket](../releases/MultiRobotStudio-0.1.0-win-x64-r6.zip), [SHA dosyası](../releases/MultiRobotStudio-0.1.0-win-x64-r6.zip.sha256), [paket doğrulaması](MASAUSTU-SIMGE-release-verification.txt) |
| `r6` ZIP'den kurulu Electron ve altı sanal robot | Pencere açılır; C++ çekirdek, SQLite, Pinocchio ve MuJoCo örnek testleri geçer; gerçek adaptör bloklu kalır | ZIP'den çıkarılmış test kopyası açıldı; 6 panel, C++/SQLite hazır, Pinocchio FK ve MuJoCo fixture'ı geçti; adaptör `adapter_blocked` | PASS, örnek simülasyon | [Paket doğrulaması](MASAUSTU-SIMGE-release-verification.txt) |
| Bu bilgisayarda varsayılan `%LOCALAPPDATA%\MultiRobotStudio\app` kurulumu | Mevcut `tools` korunur; masaüstü simgesi kurulu uygulamaya işaret eder | Kurulum çıkış kodu 0; masaüstü/Başlat hedefleri ve ICO yolları doğrulandı; mevcut `tools\pixi.exe` aynı boyutta kaldı (92.876.568 bayt) | PASS | [Kurulum](MASAUSTU-SIMGE-default-install.txt), [kısayol ve tools kontrolü](MASAUSTU-SIMGE-default-verification.txt) |
| Bu bilgisayardaki kalıcı kurulumdan uygulamayı açma | Altı sanal robot ve örnek hesaplar çalışır | Altı panel, C++ çekirdek, SQLite, Pinocchio FK, MuJoCo fixture ve bloklu gerçek adaptör PASS | PASS | [Kurulu uygulama testi](MASAUSTU-SIMGE-default-app-smoke.txt) |
| Kullanıcının simgeye çift tıklayarak görsel değerlendirmesi | Uygulama açılır, simge beğenilir | Kullanıcı gözlemi henüz yok | PENDING | [Masaüstü simgesi](../release/assets/robot-studio.ico) |

Temiz, ağ yalıtılmış ikinci Windows makinesinde kurulum ve fiziksel robot kabulü [Faz 19 test raporunda](FAZ-19-TEST.md) açık kalır. Buradaki kısayol testleri gerçek robot haberleşmesini doğrulamaz.

Masaüstündeki kısayol: `C:\Users\DELL\Desktop\Multi Robot Studio (Simulasyon).lnk`. Kurulu uygulama: `C:\Users\DELL\AppData\Local\MultiRobotStudio\app`. Çalıştırmak için masaüstü simgesine çift tıklayın. Kısayolu kaldırmak isterseniz kurulu dizindeki `UNINSTALL-STUDIO.cmd` uygulamayı da kaldırır; ayrı kullanıcı verisini silmez.
