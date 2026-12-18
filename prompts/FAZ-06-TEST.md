# Faz 06 — Bağımsız test: Telemetri ve teşhis
Geliştirme raporunu kanıt olarak kabul etmeden kaynak kodu ve gereksinimleri incele.
## Özel doğrulama
Eksik, sırasız, gecikmiş ve yinelenen örnekleri; kayıt/tekrar oynatma tutarlılığını test et.
## Genel doğrulama
Temiz derleme, ilgili birim ve entegrasyon testleri, önceki faz regresyonları, simülasyon/gerçek ortam ayrımı. Uygulanamayan testleri gerekçesiyle BLOCKED olarak işaretle.
## Kabul
Her test için girdi, beklenen sonuç, gerçek sonuç, PASS/FAIL/BLOCKED ve kanıt dosyası kaydet. Hataları düzeltip yeniden çalıştır; kapsam dışı değişiklik yapma.
reports/FAZ-06-TEST.md oluştur. Zorunlu test başarısız veya bloke ise fazı kapatma. Kullanıcı onayı bekle.
