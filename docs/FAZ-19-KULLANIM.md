# Multi Robot Studio 0.1.0 — Windows kullanım kılavuzu

Bu paket **çevrimdışı simülasyon** içindir. En fazla altı sanal robot örneği kullanır. Gerçek KRC2/KRC4 kontrolör telemetrisi, PROFINET IO veri alışverişi, robot yazma/hareket ve saha emniyet onayı pakette yoktur. IP/port kaydı ve isteğe bağlı TCP port yoklaması gerçek robot protokolünü doğrulamaz.

## Kurulum ve kaldırma

1. `MultiRobotStudio-0.1.0-win-x64-r6.zip` dosyasının SHA-256 değerini yanındaki `.zip.sha256` dosyasıyla karşılaştırın. ZIP'i yerel bir klasöre çıkartın; ZIP içinden doğrudan çalıştırmayın.
2. Çıkan klasörde `INSTALL-STUDIO.cmd` dosyasını çalıştırın. Kurulum yalnız kullanıcının `%LOCALAPPDATA%\MultiRobotStudio\app` dizinine kopyalar; yönetici hakkı istemez. Üst dizindeki mevcut `tools` gibi verileri değiştirmez. Kurulum betiği sabit kritik dosyaların SHA-256 değerlerini kopyalama öncesi ve sonrası doğrular, ardından Başlat menüsüne ve masaüstüne robot simgeli **Multi Robot Studio (Simulasyon)** kısayollarını ekler.
3. Masaüstü veya Başlat menüsü kısayolunu ya da kurulan dizindeki `START-STUDIO.cmd` dosyasını açın. Çıkarılan klasörden kurmadan da `START-STUDIO.cmd` ile taşınabilir kullanım mümkündür.
4. Kaldırmak için kurulu dizindeki `UNINSTALL-STUDIO.cmd` dosyasını çalıştırın. Kaldırma betiği yalnız `%LOCALAPPDATA%` altında doğrulanmış paket dizinini ve ona işaret eden kendi iki kısayolunu kaldırır; Electron kullanıcı verisini silmez. Kaldırmadan önce yerel ağ profillerinizi ve KRL taslaklarınızı ayrı yedekleyin.

Paket ZIP + yerel kurulum/kaldırma betikleridir; MSI veya imzalı EXE değildir. Windows SmartScreen/kurum politikaları yerel betikleri engelliyorsa sistem yöneticinizin onayladığı dağıtım yolunu kullanın. Paket kendi Electron, Python/Pinocchio/MuJoCo ve C++ çalıştırma dosyalarını taşır; kurulumda npm/pixi indirmesi yapılmaz.

## Altı robot demo hücresi

1. **Robotlar** sekmesinde `6` sanal robot ve `Normal` deneyini seçip **Senaryoyu çalıştır** düğmesine basın. Bu panel kontrolör ekranı değildir. `Bağlantı kopar` ve `Eski veri` deneyleri sanal veriye uygulanır.
2. **3B hücre** sekmesi sabit referans URDF ve örnek altı baz yerleşimini gösterir. Model gerçek R01–R06 robotlarıyla eşleştirilmedi. **Koordinasyon**, **Yörünge**, **Parça geometrisi**, **Taşıma fiziği** ve **Çarpışma** sekmeleri kendi tanımlı çevrimdışı fixture'larını çalıştırır; birleşik gerçek zamanlı robot yürütmesi değildir.
3. **Saha fizibilitesi** sekmesi kaydedilen IP/port bilgisini ve eksik kontrolör kanıtlarını gösterir. Ürün belgesi örneği çıkması kurulu opsiyon kanıtı değildir; gerçek adaptör `adapter_blocked` kalır. Demo için gerçek robot IP'si girmeniz gerekmez.
4. Bağımsız örnek kinematik karşılaştırması için `DENE-FAZ18.cmd` dosyasını çalıştırabilirsiniz. `decision:"PASS"` yalnız aynı örnek URDF üzerinde iki matematik uygulamasının eşleşmesidir; yanıtta `physicalValidation:false` bulunur.

## Paket kanıtları ve sınırları

- `release-manifest.json` sürüm 1, `mode:simulation`, `maxRobots:6`, `motionEnabled:false`, `robotWriteEnabled:false` ve kritik dosya hash'lerini içerir.
- `SBOM.cdx.json` CycloneDX 1.5 envanteridir. `licenses/npm` ve Electron çalışma zamanındaki `LICENSE`/`LICENSES.chromium.html` dosyaları dağıtılan üçüncü taraf bildirimlerini taşır. SBOM lisans alanları paket metaverisindeki beyanlardır; hukuk incelemesi yerine geçmez.
- Varsayılan çalışma verileri Electron kullanıcı verisi dizinindedir; ZIP içindeki örnek dosyalar sabit girdidir. Gerçek saha verisi bu sürüme dahil edilmedi.
- Gerçek robotlarda eşzamanlı çalışma, performans veya emniyet kabulü için Faz 17–18 raporlarındaki kontrolör belgeleri, ölçümler ve yetkili saha incelemesi gereklidir.

Faz 17–19 ayrıntılı test raporları kaynak çalışma dizininin `reports` klasöründedir; ZIP paketine eklenmemiştir.
