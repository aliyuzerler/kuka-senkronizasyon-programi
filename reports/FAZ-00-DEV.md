# Faz 00 • Fizibilite ve envanter
14 Aralık 2026 • İlk teslim • Önceki faz yok

Arşivde geliştirme planı, boş envanter şablonu ve örnek senaryo var. Üretici uyumluluk belgeleri veya kurulu kontrolör kayıtları yok. Bu nedenle her yeni KSS sürümü ayrı profil olarak değerlendirilmelidir.

| Aile | KSS | Model | Lisans | RSI | EKI | Ekran | Dosya |
|---|---|---|---|---|---|---|---|
|KRC2|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|
|KRC4|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|Bilinmiyor|

Gerçek bağlantı uygulanmadı. Bir sürüm girilmesi özelliği etkinleştirmez. Doğrulama için kontrolör başına tam KSS, model, yüklü seçenekler, lisans ve sürüme özgü üretici belgesi gerekli.

## Dosyalar ve sözleşme
- Studio.html bağımsız tarayıcı prototipi. Önerilen Electron ve C++ mimarisine geçilmedi. Dosyayı çift tıklayarak açın.
- JSON v1 deney çıktısında mode=simulation, simTimeMs ve durationMs tam sayı milisaniyedir. robotProfiles dizisinde id, controllerFamily, kssVersion, modelId, license, source, capabilities, readyMs, startMs ve endMs bulunur. Boş metin bilinmeyen bilgidir. null yeteneğin doğrulanmadığını veya olayın henüz gerçekleşmediğini gösterir. events dizisi ms ve msg alanlarını taşır. İçe aktarma yoktur.
- Örnek deneyde 6 robot, R06 için 2000 ms hazırlık ve 8000 ms hareket seçilir. Ortak başlangıç son hazır olma anıdır. İlerleme sanal zamana bağlı kübik eğri ile gösterilir. Rastgelelik yoktur.
- test.cjs ve inventory-test.cjs tarayıcı testleridir. Node.js, erişilebilir Playwright ve Chrome ile proje dizininde node test.cjs ve node inventory-test.cjs çalıştırıldı. İkisi de başarılı.
- reports/PLAN.md, FAZ-00-DEV.md, FAZ-00-TEST.md, results.txt ve inventory.txt plan, rapor ve kanıtlardır. Orijinal kit korunmuştur.
