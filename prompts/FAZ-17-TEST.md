# Faz 17 — Bağımsız test: Gerçek kontrolör fizibilitesi
Geliştirme raporunu kanıt olarak kabul etmeden kaynak kodu ve gereksinimleri incele.
## Özel doğrulama
Belge kanıtı, yetki, sürüm uyumu, salt okunur sözleşme ve yazma/hareket yollarının kapalı olduğunu doğrula.
## Genel doğrulama
Temiz derleme, ilgili birim ve entegrasyon testleri, önceki faz regresyonları, simülasyon/gerçek ortam ayrımı. Uygulanamayan testleri gerekçesiyle BLOCKED olarak işaretle.
## Kabul
Her test için girdi, beklenen sonuç, gerçek sonuç, PASS/FAIL/BLOCKED ve kanıt dosyası kaydet. Hataları düzeltip yeniden çalıştır; kapsam dışı değişiklik yapma.
reports/FAZ-17-TEST.md oluştur. Zorunlu test başarısız veya bloke ise fazı kapatma. Kullanıcı onayı bekle.
