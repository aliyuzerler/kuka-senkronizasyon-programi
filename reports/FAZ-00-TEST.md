# Faz 00 • Test raporu ve kullanıcı deneyi
14 Aralık 2026 | Windows | Node 24.24.0 | Chrome 159.0.8154.59 | Playwright

**Karar — Faz 00 kapsamı kabul edildi.** Kullanıcı 14 Aralık 2026 tarihinde Faz 00 testlerinin bitirilip Faz 01'e geçilmesini istedi. Aynı gün otomatik testler yeniden çalıştırıldı ve geçti. Sonuçlar [yeniden test kaydında](FAZ-00-retest.txt) bulunur. Envanter arayüzü ile şematik ortak zaman çizelgesi doğrulandı. Gerçek KRC2/KRC4 sürüm uyumluluğu, kurulu sistem kayıtları ve üretici kanıtları bulunmadığı için BLOCKED kalır. Bu durum gerçek adaptör için onay anlamına gelmez. Robot dinamiği ve bağımsız kontrolör senkronizasyonu bu fazda ölçülmedi.

Sonraki kullanıcı talebi üst sınırı altı robota indirdi. Bu rapordaki 12 ve 24 robot sonuçları testin yapıldığı tarihe aittir. Güncel HTML prototipi ve masaüstü uygulaması en fazla altı robot kabul eder. Güncel regresyon [Faz 03 kaydındadır](FAZ-03-phase00-regression.txt).

Studio.html SHA-256 `3B0E594A573AD952C29E543F9A165F2B8020BB43C1F8FB343431920B30D95DE1`

## Envanter
Kanıt A [inventory.txt](inventory.txt) ve [test kodu](../inventory-test.cjs). Kanıt B [results.txt](results.txt) ve [test kodu](../test.cjs).

| Test ve girdi | Beklenen | Gözlenen | Karar | Kanıt |
|---|---|---|---|---|
|01 Yeni tarayıcı oturumu | Dosya doğrudan açılır | İki ayrı Chrome sürecinde açıldı | PASS | A,B |
|02 R01 ailesini KRC2 yap, TEST-KSS, TEST-MODEL, TEST-LICENSE gir, 24 robota çık | Alanlar korunur | Dört değer JSON ile birebir eşleşti, R03 KRC4 kaldı | PASS | A |
|03 Boş bırakılan 23 profil | Sahte sürüm veya lisans atanmaz | Üç alan da boş | PASS | A |
|04 Deney kaydı indir | v1, simülasyon, benzersiz kimlik | 24 farklı kimlik, version 1, simulation | PASS | A |
|05 Elle sürüm girildikten sonra erişimler | Bilinmeyenler kapalı | 24 × 4 yetenek null, gözlenen uzak sayfa isteği 0 | PASS | A |
|06 KRC2 ve KRC4 saha eşleşmesi | Sürüm, model, lisans ve üretici kanıtı | Arşivde kurulu sistem kayıtları ve sürüm belgeleri yok | BLOCKED | [Matris](FAZ-00-DEV.md) |

## Ek zaman çizelgesi gösterim deneyi
Her koşuda robot sayısı ve kart sayısı karşılaştırıldı. Son robotun hazırlık süresi 2 s, hareket süresi 8 s. Başlatmadan yaklaşık 150 ms sonra hazırlık kontrol edildi. Duraklatma sırasında 150 ms arayla iki saat okuması karşılaştırıldı. Devam sonrası JSON içindeki her robotun başlangıç ve bitiş alanları denetlendi.

| Girdi | Beklenen | Gözlenen | Karar | Kanıt |
|---|---|---|---|---|
|6 robot, R06 gecikmeli|5/6 hazır, ilerleme %0, başlangıç 2 s, bitiş 10 s|5/6, %0, tümü 2000–10000 ms|PASS|B|
|12 robot, R12 gecikmeli|11/12 hazır, aynı zamanlar|11/12, %0, tümü 2000–10000 ms|PASS|B|
|24 robot, R24 gecikmeli|23/24 hazır, aynı zamanlar|23/24, %0, tümü 2000–10000 ms|PASS|B|
|Üç ölçekte duraklat, devam et, sıfırla|Saat donar, hareket tamamlanır, saat sıfırlanır|Okumalar eşit, tamamlandı, 0.000 s|PASS|B|
|24 robot, gecikme yok|Hemen hareket|Harekette, yakalanan sayfa hatası yok|PASS|B|

**Ölçüm sınırı.** 0 ms fark, bütün profillere tek bir sanal başlangıç atanmasından gelir. Bu, altı veya daha fazla bağımsız robotun senkronize hareket ettiğine dair kanıt değildir. SVG kollar gerçek robot geometrisi veya fizik modeli değildir. Bağımsız kontrolör saatleri, ağ gecikmesi, fizik adımı, TCP doğruluğu ve çarpışmalar ölçülmedi. Tarayıcı çizimi ortak saate bağlıdır. Derleme gerektirmeyen HTML kullanıldı. Önceki faz regresyonu yoktur. Sonraki test ortamları [simülasyon ve test stratejisinde](../docs/TEST-STRATEJISI.md) belirtilir.

## Birlikte deneyelim
1. Studio.html açılınca 6 robot ve 8 saniye seçili kalsın. Geciken robotu R06, gecikmeyi 2 saniye yapın.
2. Başlat'a basın. Beş robot hazır beklerken R06 hazırlanmalı. İlk iki saniyede hiçbir kol hareket etmemeli.
3. Hareket sırasında Duraklat'a basın. Saat ve açılar sabit kalmalı. Devam'a basın.
4. 10.000 s anında bütün kartlar %100 göstermeli. Deney kaydını indirin ve startMs ile endMs değerlerini karşılaştırın.
5. Sıfırla ile 24 robota geçin, geciken robotu R24 seçip tekrarlayın. Görsel takılma veya farklı sonuç varsa robot kimliğini ve sanal saati kaydedin.

Kullanıcı Faz 00'ı bitirip sonraki faza geçmeyi onayladı. Kullanıcının uygulamayı bizzat çalıştırdığına dair gözlem verilmedi. Otomatik testler aynı gün yeniden çalıştırıldı ve yukarıdaki sonuçlar tekrarlandı.
