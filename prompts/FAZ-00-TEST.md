# Faz 00 — Bağımsız test: Fizibilite ve envanter
Geliştirme raporunu kanıt olarak kabul etmeden kaynak kodu ve gereksinimleri incele.
## Özel doğrulama
Her iddianın üretici belgesi veya deney kaydı olduğunu; bilinmeyen yeteneklerin kapalı kaldığını kontrol et.
## Genel doğrulama
Temiz derleme, ilgili birim ve entegrasyon testleri, önceki faz regresyonları, simülasyon/gerçek ortam ayrımı. Uygulanamayan testleri gerekçesiyle BLOCKED olarak işaretle.
## Kabul
Her test için girdi, beklenen sonuç, gerçek sonuç, PASS/FAIL/BLOCKED ve kanıt dosyası kaydet. Hataları düzeltip yeniden çalıştır; kapsam dışı değişiklik yapma.
reports/FAZ-00-TEST.md oluştur. Zorunlu test başarısız veya bloke ise fazı kapatma. Kullanıcı onayı bekle.
