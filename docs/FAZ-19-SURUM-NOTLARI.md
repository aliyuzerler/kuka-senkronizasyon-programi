# Multi Robot Studio 0.1.0 — sürüm notları

17 Aralık 2026. Windows x64 çevrimdışı simülasyon paketi.

## Dahil edilenler

- En fazla altı sanal robot paneli, sanal arıza/telemetri, ağ envanteri ve yalnız TCP port yoklaması.
- Kaynağı sabitlenmiş örnek URDF için Pinocchio kinematik, Three.js görünüm, MuJoCo örnek parça fixture'ları, çevrimdışı koordinasyon/yörünge/geometri/çarpışma deneyleri.
- Faz 17 salt okunur kontrolör fizibilite ekranı; tüm gerçek adaptör yetenekleri kapalı.
- Faz 18 sabit örnek modelin bağımsız Eigen/Pinocchio karşılaştırma aracı.
- Electron, C++ ve Python çalışma zamanlarını taşıyan Windows ZIP; kurulum/kaldırma betikleri, sürüm 1 manifest, CycloneDX SBOM ve üçüncü taraf lisans bildirimleri. `r6` paketinde masaüstü ve Başlat menüsü için robot simgesi bulunur.

## Bilinen sınırlar

- R01–R06 gerçek kontrolör KSS/opsiyon/protokol belgeleri doğrulanmadı. IP/port girmek robotla uygulama protokolü kurmaz.
- PROFINET IO, gerçek robot veri okuma, hareket, yazma, emniyet reseti veya uzaktan jog yok.
- Örnek URDF ve hücre geometrisi sahadaki robotlar değildir. OfficeLite/RoboDK karşılaştırması kullanıcıda henüz bulunmadığı için yapılamadı.
- Faz 16'da 60 saniyelik yükte süreç RSS artışı gözlenmişti; uzun çalışma kararlılığı kanıtlanmadı. Masaüstü JS paketi için 500 kB üstü derleme uyarısı sürüyor.
- Windows ZIP kurulumunun hedefi kullanıcı dizinidir; sistem genelinde MSI/EXE veya kod imzası yoktur. Tamamen temiz başka Windows makinesindeki sonuç bu bilgisayardaki testle aynı kabul edilmez.

Saha kabulü Faz 17–18'de **BLOCKED**. Bu sürümün `decision:PASS` deneyleri yalnız belirtilen sanal/örnek verilere aittir.
