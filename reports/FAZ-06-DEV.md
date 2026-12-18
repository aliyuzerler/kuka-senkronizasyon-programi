# Faz 06 geliştirme raporu

15 Aralık 2026. Kullanıcı, önceki faz testleri geçtiyse sonraki faza geçilmesini açıkça söyledi. [Faz 05 test raporunda](FAZ-05-TEST.md) otomatik yazılım testleri PASS, kullanıcı deneyi beklemedeydi. [Faz 06 planı](FAZ-06-PLAN.md) ve [telemetri sözleşmesi](../docs/FAZ-06-SOZLESME.md) bu çalışmanın kapsamını belirler.

## Uygulanan çalışma

- `apps/desktop/telemetry.cjs` C++ çekirdeğinin sanal senaryo anlık görüntülerini robot başına artan örnek sıralarına dönüştürür. Kaynak `simulation` olarak kalır. Eksen, TCP pozu, I/O ve gerçek kontrolör modu `null` olur; fiziksel sayı üretilmez.
- Aynı modül eksik, yinelenen, sırasız, gecikmiş ve alma zamanı geri giden örnekleri ayrı teşhis olayları olarak sınıflandırır. Kaynak kalite `good/stale/disconnected` ayrıca saklanır. 250 ms gecikme eşiği yalnızca uygulama test seçimidir.
- `apps/desktop/metadata.cjs` SQLite şemasını sürüm 5'e yükseltir. Telemetri oturumları JSON ve SHA-256 özetiyle saklanır; tekrar açılırken özet ve örnek sayısı yeniden doğrulanır. Önceki katalog, KRL ve ağ tabloları korunur.
- `apps/desktop/main.cjs`, `ipc.cjs`, `preload.cjs` 1–6 robot için sanal kayıt, liste ve tekrar okuma çağrılarını ekler. Renderer telemetri baytı, ağ adresi veya hareket komutu sağlayamaz. Kayıt C++ senaryosundan sunucu tarafında üretilir ve diğer metadata yazmalarıyla aynı kuyruğa girer.
- `apps/desktop/src/TelemetryPanel.tsx` kayıtlı oturumu seçme, adım adım inceleme, oynatma ve kalite/teşhis görünümünü ekler. Oynatma saklanan örnekleri kullanır. Örnek senaryo [phase06-six-stale.json](../scenarios/phase06-six-stale.json) dosyasındadır.

## Gözlenen sonuçlar

Altı robotlu `stale` sanal senaryo 7 aşama ve 42 kayıtlı örnek üretti. Son aşamada R06 `stale` oldu; sanal adaptör sırası 2'de kalırken telemetri kayıt sırası 7'ye çıktı. Eksen, TCP ve I/O alanları `null` kaldı. Başlangıçta 6 bağlantısız kalite olayı ve son aşamada 1 eski veri olayı olmak üzere 7 kalite teşhisi gösterildi. Bu sayı gerçek alarm veya ağ gecikmesi ölçümü değildir.

Temiz CMake yapılandırması/derlemesi, 3/3 CTest, C++ protokol testleri, 30 Vitest testi, Electron entegrasyonu ve eski HTML regresyonları geçti. Ayrıntılar [Faz 06 test raporunda](FAZ-06-TEST.md).

## Düzeltme ve sınırlar

İlk Electron entegrasyon denemesinde yeniden açılan pencerede test betiğinin yerel `recorded` değişkeni tarayıcı bağlamına taşınmadı. Betik oturum kimliğini `evaluate` argümanı olarak verecek şekilde düzeltildi ve tüm entegrasyon yeniden geçti. Ürün kodunda bu hata yoktu.

Gerçek KRC2/KRC4 telemetri servisi, eksen/TCP/I/O/alarmlar, cihaz saati eşleştirmesi ve PROFINET IO akışı uygulanmadı. İki sanal zaman damgası eşit olduğundan UI'daki kayıtlar ağ gecikmesi ölçmez. Kinematik ve fizik simülasyonu henüz yoktur. Monaco kaynaklı büyük JavaScript parçası uyarısı sürer. Kullanıcının Faz 06 uygulama deneyi kaydedilmedi.

Faz 03 görsel kanıtları sonraki regresyon betiğinde üzerine yazılmış olduğundan yanlış faz başlıklı görseller [Faz 03 test raporundan](FAZ-03-TEST.md) çıkarıldı. Faz 06 entegrasyon betiği artık bütün ekran görüntülerini Faz 06 adlarıyla üretir.

## Değişen dosyalar

`apps/desktop/telemetry.cjs`, `metadata.cjs`, `main.cjs`, `ipc.cjs`, `preload.cjs`, `desktop-integration.cjs`, `src/TelemetryPanel.tsx`, `src/main.tsx`, `src/style.css`, `src/telemetry.test.ts`, `src/metadata.test.ts`, `src/ipc.test.ts`, `docs/FAZ-06-SOZLESME.md`, `docs/VERI-SOZLESMESI.md`, `scenarios/phase06-six-stale.json`, `README.md`, `reports/FAZ-06-*` ve geçmiş Faz 03 görsel kanıtı düzeltmesi.
