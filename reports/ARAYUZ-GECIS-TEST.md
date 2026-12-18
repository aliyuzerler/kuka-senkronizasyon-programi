# Tek pencere sekmeli arayüz — değişiklik ve test raporu

15 Aralık 2026. Kullanıcının alt alta uzayan bölümleri tek arayüzde toplama isteği üzerine yedi üst sekme eklendi. Faz 09 ağ modeli ve gerçek bağlantı kapsamı değişmedi.

Bu rapor yedi sekmeli Faz 09 arayüzünün test anını belgeler. Faz 10'da sekizinci **Koordinasyon**, Faz 11'de dokuzuncu **Yörünge**, Faz 12'de onuncu **Parça geometrisi**, Faz 13'te on birinci **Taşıma fiziği**, Faz 14'te on ikinci **Çarpışma**, Faz 15'te on üçüncü **Dayanıklılık**, Faz 16'da on dördüncü **Performans** sekmesi eklendi; güncel sekme sayısı [Faz 16 entegrasyonunda](FAZ-16-electron.txt) doğrulandı. Aynı adlardaki ekran görüntüleri son regresyon çalışmasında güncel on dört sekmeli uygulamayla yenilendi.

## Uygulama

- `Robotlar`, `KRL Studio`, `Arşiv ve imaj`, `Telemetri`, `Kinematik`, `3B hücre`, `Ağ deneyi` aynı pencerenin sekmeleridir.
- İlk açılışta yalnız Robotlar içeriği yüklenir. Diğer bölümler ilk seçildiğinde açılır; daha sonra gizlenerek girdileri korunur. Bir anda tek bölüm görünür.
- Üst çubuk sayfa kaydırılırken görünür kalır. Dar pencerede yatay kaydırılır; sol/sağ ok, Home ve End tuşlarıyla da geçiş yapılır.
- 3B sekmesi kapanınca WebGL çizimi temizlenir; geri açılınca sahne yeniden kurulur. Telemetri ve fizik oynatması gizli sekmede durur. Yerel kayıtlar ve IPC yetkileri değişmedi.

## Test sonuçları

| Girdi | Beklenen | Gözlenen | Karar | Kanıt |
|---|---|---|---|---|
| İlk açılış | 7 sekme; Robotlar seçili; yalnız 1 bölüm görünür; diğerleri ilk kullanımda açılır | 7 sekme, 1 görünür bölüm, KRL ilk açılışta henüz yüklenmemiş | PASS | [Electron](ARAYUZ-GECIS-electron.txt), [robot ekranı](ARAYUZ-ROBOTLAR.png) |
| Sağ/sol ok ile sekme geçişi | Odak ve `aria-selected` seçilen bölüme taşınır | Robotlar→KRL→Robotlar geçti | PASS | [Electron](ARAYUZ-GECIS-electron.txt) |
| KRL kaydı ardından başka sekmeye geçip dönme | Belge adı ve düzenleyici durumu korunur | `DEMO` adı korundu; sürüm, fark ve geri alma akışı geçti | PASS | [Electron](ARAYUZ-GECIS-electron.txt) |
| 3B sahnede 1 kol seçip kapatıp açma | Seçim kalır; gizliyken canvas yok, dönünce yeniden oluşur; oynatma durur | 1 kol seçimi korundu; canvas sayısı gizliyken 0, dönüşte yeniden görünür; duraklatma düğmesi pasif | PASS | [Electron](ARAYUZ-GECIS-electron.txt) |
| Telemetri oynarken sekme değiştirme | Gizli oynatma durur, kayıt kaybolmaz | Duraklatma düğmesi pasif; kayıt regresyonu geçti | PASS | [Electron](ARAYUZ-GECIS-electron.txt) |
| Ağ deneyinde 1 robot/temiz hat seçip sekme değiştirip dönme | Seçim ve 10 olay korunur | `1` ve 10 olay korundu | PASS | [Electron](ARAYUZ-GECIS-electron.txt), [ekran](ARAYUZ-GECIS.png) |
| 780 px pencere | Üst sekmeler yatay kayar; sayfanın kendisinde yatay taşma yok; son sekmeye erişilir | Nav genişliği görünür alandan büyük, sayfa genişliği sınır içinde, Ağ deneyi seçildi | PASS | [Electron](ARAYUZ-GECIS-electron.txt), [dar ekran](ARAYUZ-DAR.png) |
| `pnpm build` | TypeScript ve üretim paketi oluşur | PASS; mevcut büyük JS paketi uyarısı sürüyor | PASS, uyarılı | [Derleme](ARAYUZ-GECIS-build.txt) |
| `pnpm test` | Önceki birim testleri korunur | 12 dosya, 44 test geçti | PASS | [Vitest](ARAYUZ-GECIS-vitest.txt) |
| Tam masaüstü regresyonu | KRL, katalog, telemetri, kinematik, 3B, ağ deneyi ve 6 robot paneli çalışır | Uçtan uca test geçti; sayfa hatası ve TCP test sunucusuna uygulama baytı yok | PASS | [Electron](ARAYUZ-GECIS-electron.txt) |

## Kullanıcı deneyi

Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile yeniden açın. Üstteki sekmelerden Robotlar, KRL Studio ve 3B hücre arasında geçin. Bir sekmeye dönünce bıraktığınız seçim korunmalı; aynı anda iki bölüm alt alta görünmemeli. Pencereyi daralttığınızda sekme çubuğu yatay kaydırılabilir olmalı.

## Değişen dosyalar ve sınır

`apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/DigitalTwinPanel.tsx`, `apps/desktop/src/TelemetryPanel.tsx`, `apps/desktop/desktop-integration.cjs`, `README.md`, `docs/MIMARI.md` güncellendi. Bu arayüz düzenlemesi gerçek KRC2/KRC4 haberleşmesi eklemez. Ziyaret edilen sekmelerin form durumu uygulama açıkken bellekte kalır; henüz kaydedilmemiş taslaklar uygulama kapatılınca saklanmaz.
