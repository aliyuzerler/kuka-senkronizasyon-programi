# Faz 19 geliştirme raporu — Windows çevrimdışı dağıtım

17 Aralık 2026. **Geliştirme sonucu:** Windows x64 için `0.1.0` simülasyon ZIP'i üretildi. Bu bir MSI veya imzalı EXE değildir. Gerçek KRC2/KRC4 veri okuma, PROFINET IO, hareket ve yazma yeteneği yoktur.

Bu rapor `r4` temel paketini anlatır. Robot simgeli güncel `r6` paketi [masaüstü simgesi ek raporunda](MASAUSTU-SIMGE-TEST.md) izlenir.

## Girdi ve tasarım

[Faz 18 kabulü](FAZ-18-TEST.md) yalnız örnek modelin bağımsız matematik karşılaştırmasını geçirmişti; saha kabulü BLOCKED. [Faz 19 geliştirme gereksinimi](../prompts/FAZ-19-GELISTIRME.md) Windows paketi, demo, kılavuz, SBOM ve sürüm notları istiyor. Kurulumun yönetici hakkı ve indirme gerektirmemesi için Electron, C++ çekirdeği ve mevcut Pixi/Python/Pinocchio/MuJoCo ortamı ZIP'e alındı. En fazla altı robot sınırı hem manifestte hem uygulamada gösteriliyor. Örnek URDF sahadaki altı robotun ölçülmüş modeli değildir.

Paket sözleşmesi [release-manifest.json](../releases/MultiRobotStudio-0.1.0-win-x64/release-manifest.json): `schemaVersion:1`, `productId:multi-robot-studio-simulation`, `version:0.1.0`, `platform:win-x64`, `mode:simulation`, `maxRobots:6`, `motionEnabled:false`, `robotWriteEnabled:false`. `criticalSha256` kurulum betikleri, Electron, masaüstü girişleri, C++/Python ikilileri ve örnek model/senaryo dosyalarının hash'lerini taşır. Manifestte yazmayan dosyalar bu kritik hash kontrolünün kapsamında değildir.

## Uygulama ve değişen dosyalar

| Alan | Dosyalar | Sonuç |
|---|---|---|
| Paketleme | [build_bundle.py](../release/build_bundle.py), [başlatıcı](../release/START-STUDIO.cmd), [kurulum başlatıcısı](../release/INSTALL-STUDIO.cmd), [kaldırma başlatıcısı](../release/UNINSTALL-STUDIO.cmd) | Sürümlü ZIP, SHA-256 yan dosyası, sabit çalışma ortamı ve örnek senaryolar |
| Kurulum | [Install-Studio.ps1](../release/Install-Studio.ps1), [Uninstall-Studio.ps1](../release/Uninstall-Studio.ps1) | Kullanıcı dizinine kopyalama, kritik hash kontrolü, Başlat menüsü kısayolu ve sınırlandırılmış kaldırma |
| Doğrulama | [verify_bundle.py](../release/verify_bundle.py), [test_installed.cjs](../release/test_installed.cjs), [test_shortcut.py](../release/test_shortcut.py) | ZIP, kurulum, çevrimdışı Electron, bozulmuş paket reddi, kısayol ve kaldırma deneyleri |
| Kullanıcı yüzeyi | [main.tsx](../apps/desktop/src/main.tsx), [kılavuz](../docs/FAZ-19-KULLANIM.md), [sürüm notları](../docs/FAZ-19-SURUM-NOTLARI.md) | `SİMÜLASYON 0.1.0 · EN FAZLA 6 ROBOT` başlığı ve deneme adımları |
| Teknik belgeler | [README](../README.md), [mimari](../docs/MIMARI.md), [test stratejisi](../docs/TEST-STRATEJISI.md) | Dağıtım kapsamı, gerçek/sanal ayrımı ve test yolu |

Bu raporda doğrulanan dağıtım [MultiRobotStudio-0.1.0-win-x64-r4.zip](../releases/MultiRobotStudio-0.1.0-win-x64-r4.zip): **623.292.924 bayt**, SHA-256 `dc7d6e3f2ffd7e8d71d0f8abb284e361ee8354bda4bf43ce8e4811c4303e6c0a`. [SHA yan dosyası](../releases/MultiRobotStudio-0.1.0-win-x64-r4.zip.sha256) aynı değeri içerir. İlk paket denemesi kurulum doğrulama hatası nedeniyle geçersiz olarak adlandırıldı. `-r2.zip` kurulumdan geçse de kılavuzda ZIP'de bulunmayan rapor bağlantıları vardı. `-r3.zip` bir test çalışmasının oluşturduğu Python `__pycache__` dosyasını taşıyordu. Kılavuz ve paketleme filtresi düzeltilerek `-r4.zip` üretildi; eski ZIP'ler `superseded-do-not-use` olarak yeniden adlandırıldı. Güncel ikonlu dağıtım `-r6.zip`tir.

## Derleme ve geliştirme testleri

| Komut / işlem | Gözlem | Kanıt |
|---|---|---|
| Masaüstü `pnpm run build` | TypeScript/Vite PASS; 3.708,50 kB JS parçası için boyut uyarısı | [Derleme](FAZ-19-build.txt) |
| Masaüstü `pnpm run test` | 20 test dosyasında 97/97 PASS | [Vitest](FAZ-19-vitest.txt) |
| `cmake -S core -B core/build-phase19-clean -G Ninja`, `cmake --build`, `ctest --test-dir ...` | 11/11 derleme, 4/4 CTest PASS | [Yapılandırma](FAZ-19-core-config.txt), [derleme](FAZ-19-core-build.txt), [CTest](FAZ-19-core-ctest.txt) |
| `python release/build_bundle.py --resume` | `-r4.zip` üretildi; 103 SBOM bileşeni | [Paketleme](FAZ-19-package-build-r4.txt) |
| `python release/verify_bundle.py` | ZIP 49.570 giriş/CRC/hash PASS; kurulum/açılış/kaldırma PASS; bozuk paket ve dış hedef reddi PASS | [Tam doğrulama](FAZ-19-release-verification-r4.txt) |
| Çıkarılmış pakette `DENE-FAZ18.cmd --no-pause` | Altı örnek robotun Eigen/Pinocchio karşılaştırması PASS, `physicalValidation:false` | [Faz 18 paket regresyonu](FAZ-19-phase18-bundle-regression-r4.txt) |

İlk paketleme denemesinde `pnpm` çıktısındaki Unicode yolun Windows varsayılan kodlamasıyla okunması hata verdi; UTF-8 okuma düzeltildi ([ilk kayıt](FAZ-19-package-build.txt)). İlk ZIP'te PowerShell `Get-FileHash` kullanımı bu bilgisayardaki kurulum testinde hata verdi; .NET SHA-256 kullanılarak `-r2` üretildi ([ilk doğrulama](FAZ-19-release-verification.txt)). Başlat menüsü testinin ilk denemesinde test aracının PowerShell argüman aktarımı hata verdi; kurulan deneme kopyası kaldırıldı ve test aracı düzeltildi.

## SBOM ve açık konular

[SBOM.cdx.json](../releases/MultiRobotStudio-0.1.0-win-x64/SBOM.cdx.json) CycloneDX 1.5'tir: 12 pnpm üretim bağımlılığı, 90 Pixi ortam bileşeni ve 1 Electron kaydı. Tüm 103 kayıt lisans adı metaverisi taşır; [envanter özeti](FAZ-19-license-inventory.txt) `casadi` için `LGPL-3.0-or-later`, `libiconv` için `LGPL-2.1-only` beyanını da gösterir. Electron/Chromium bildirim dosyaları pakette bulunur. Bu metaveri ve dosya varlığı lisans yükümlülüklerinin tamamlandığını kanıtlamaz; dağıtım öncesi ayrı uzman incelemesi açık.

Tamamen temiz ikinci Windows x64 makinede kurulum yapılmadı. Kullanıcıya ait gerçek kontrolör KSS/opsiyon/protokol kanıtları, robot model/kalibrasyonu ve saha emniyet kabulü yoktur. Dolayısıyla geliştirme çıktısı **çevrimdışı simülasyon paketi** olarak test fazına hazırdır; fiziksel robot teslimatı olarak kabul edilmez. Ayrıntılı kabul durumu [Faz 19 test raporunda](FAZ-19-TEST.md).
