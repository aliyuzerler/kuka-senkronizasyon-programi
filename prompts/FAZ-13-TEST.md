# Faz 13 — Bağımsız test: Ortak parça taşıma
Geliştirme raporunu kanıt olarak kabul etmeden kaynak kodu ve gereksinimleri incele.
## Özel doğrulama
Kütle merkezi değişimi, kavrama kaybı, aşırı kısıtlama, kuvvet/tork ve göreceli poz hatalarını incele.
## Genel doğrulama
Temiz derleme, ilgili birim ve entegrasyon testleri, önceki faz regresyonları, simülasyon/gerçek ortam ayrımı. Uygulanamayan testleri gerekçesiyle BLOCKED olarak işaretle.
## Kabul
Her test için girdi, beklenen sonuç, gerçek sonuç, PASS/FAIL/BLOCKED ve kanıt dosyası kaydet. Hataları düzeltip yeniden çalıştır; kapsam dışı değişiklik yapma.
reports/FAZ-13-TEST.md oluştur. Zorunlu test başarısız veya bloke ise fazı kapatma. Kullanıcı onayı bekle.
