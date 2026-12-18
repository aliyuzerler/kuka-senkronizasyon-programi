# Faz 16 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows x64 | Intel Core i7-10750H | Node v24.24.0 | MuJoCo 3.6.0

**Karar:** Tanımlı yazılım ve MuJoCo fixture ölçüm araçları, 1/3/6 robot sınırı, 2×6/4×6 bağımsız oturum stresi ve otomatik regresyonlar **PASS**. 60 s süreç RSS artışı **AÇIK BULGU**; kalıcı bellek kararlılığı kanıtlanmadı. Gerçek robot çevrimi ve gerçek zaman garantisi **BLOCKED**. Kullanıcının masaüstü deneyi **PENDING**. [Ölçüm sözleşmesi](../docs/FAZ-16-PERFORMANS.md).

`p50/p95/p99` sıralı örnekte en yakın üst sıra yöntemiyle hesaplandı. İş yükü satırlarında örnek **50 tekrarın toplam süresi**; beş bağımsız koşunun yüzdeliklerinin medyanı gösterilir. `max` beş koşu içindeki en yüksek gözlemdir. Tekrarlı koşuların ham değerleri [benchmark verisinde](FAZ-16-benchmark-raw.json), özetler [burada](FAZ-16-summary.json).

| Girdi ve ölçüm | p50 | p95 | p99 | Maksimum | Karar/kanıt |
|---|---:|---:|---:|---:|---|
| 1 robot, tek oturum, 200 örnek × 50 tekrar, 5 koşu; sanal bariyer + arıza iş yükü (ms) | 0,162 | 0,247 | 0,300 | 1,211 | PASS · [özet](FAZ-16-summary.json) |
| 3 robot, tek oturum, aynı iş yükü (ms) | 0,255 | 0,331 | 0,370 | 0,463 | PASS · [özet](FAZ-16-summary.json) |
| 6 robot, tek oturum, aynı iş yükü (ms) | 0,427 | 0,521 | 0,559 | 0,850 | PASS · [özet](FAZ-16-summary.json) |
| 2×6 **bağımsız oturum**, 12 eşdeğer sanal örnek (ms/iki oturum grubu) | 0,904 | 0,969 | 1,020 | 1,594 | PASS, tek hücre değil · [özet](FAZ-16-summary.json) |
| 4×6 **bağımsız oturum**, 24 eşdeğer sanal örnek (ms/dört oturum grubu) | 1,763 | 1,895 | 2,003 | 2,487 | PASS, tek hücre değil · [özet](FAZ-16-summary.json) |

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| 1/3/6 uygulama isteği; 7/12/24 robot ve `write`/`host` isteği | En fazla 6 robot geçer; donanım benzeri ve fazla alan reddedilir | 1/3/6 ölçüldü; 7/12/24 ve fazladan alan Node/IPC sınırlarında reddedildi | PASS | [Vitest](FAZ-16-vitest.txt), [Electron](FAZ-16-electron.txt) |
| 6 robot sanal iş yükü, beş koşu | Duvar/CPU/RSS gerçek saat/süreçten kaydedilir; yüzdelikler sıralı | Medyan duvar 89,167 ms (koşu aralığı 84,803–93,392); medyan CPU zamanı 94 ms; p50/95/99 ve maksimum üst tabloda | PASS, makineye özgü | [Ham veri](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json) |
| 2×6/4×6 bağımsız oturum, beş koşu | 12/24 eşdeğer yük yalnız ayrı altı robot oturumlarıyla ölçülür | 2×6 medyan duvar 179,605 ms; 4×6 medyan 355,408 ms; oturum başına robot sayısı daima 6 | PASS, çevrimdışı stres | [Ham veri](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json) |
| Electron renderer–ana süreç IPC + sanal koordinasyon, her yük için 100 tur | p50/p95/p99/maksimum ve ham turlar kaydedilir; üst sayı tek oturumda 6 | 6 robot: 0,3/0,5/0,5/1,1 ms; 2×6 çağrı grubu: 0,5/0,7/0,8/0,8 ms; 4×6: 0,9/1,2/1,3/4,1 ms | PASS, IPC + hesaplama | [IPC ham turlar](FAZ-16-ipc-raw.json), [Electron](FAZ-16-electron.txt) |
| MuJoCo altı pad fixture, 1000 adım × beş koşu | 5 ms fizik model adımı hesaplama süresinden ayrılır; adım yüzdelikleri ve süreç RSS kaydedilir | Tek fixture adım p95 medyanı 23,0 µs; p99 medyanı 30,3 µs; beş koşudaki en büyük adım 68,7 µs; Python süreç RSS medyanı yaklaşık 48,07→48,14 MiB | PASS, örnek fixture | [Ham veri](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json), [fizik testleri](FAZ-16-physics-unit.txt) |
| 2/4 bağımsız MuJoCo altı pad fixture'ı | Örnek sayısı 2000/4000; fizik model zamanı her fixture'da ayrı | 2 fixture p95 medyanı 23,2 µs; 4 fixture 23,1 µs; 4 fixture koşularında tek adım maksimumu 645,3 µs | PASS, robot fiziği değil | [Ham veri](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json) |
| 6 robot tek oturum, 60 s süreli çalışma | Süre, iş sayısı ve RSS eğilimi kaydedilir; sıfır hata | 60,096 s; 279 batch; 6.975.000 iş yükü tekrarı; başlangıç/son/tepe RSS 58,19/112,36/112,36 MiB | PASS, 60 s çalıştı; bellek artışı açık | [Çalıştırma](FAZ-16-benchmark-run.txt), [ham RSS eğilimi](FAZ-16-benchmark-raw.json), [özet](FAZ-16-summary.json) |
| Aynı yük 60 s, her 10 s elle GC tanısı | JS heap sonrası eğilim RSS artışından ayrılır | Çöp toplama sonrası JS heap 4,85→5,10 MiB; süreç RSS 37,61→109,60 MiB. RSS nedeni belirlenmedi | PASS, tanı ölçüldü; neden açık | [Tanı çıktısı](FAZ-16-memory-diagnostic.txt), [tanı verisi](FAZ-16-memory-diagnostic.json) |
| Sabit `[1..100]` yüzdelik örnekleri, boş/NaN örnekleri | Yakın üst sıra 50/95/99/100; geçersiz örnek reddi | Bire bir değerler ve ret testleri geçti | PASS | [Vitest](FAZ-16-vitest.txt), [fizik testleri](FAZ-16-physics-unit.txt) |
| Electron Performans sekmesi, 6→3 robot, 100 örnek, sekme geçişi | Ölçüm tablosu, RSS eğilimi, yalnız 1/3/6 seçimi ve tek görünür panel | 3 gecikme satırı, 11 bellek satırı, 14 sekme, seçim korunması ve sayfa hatası 0 | PASS | [Electron](FAZ-16-electron.txt), [ekran](FAZ-16-performance-six.png) |
| Temiz CMake yapılandırma/derleme/CTest | Önceki C++ sözleşmeleri korunur | 9/9 derleme, 4/4 CTest | PASS | [Yapılandırma](FAZ-16-core-config.txt), [derleme](FAZ-16-core-build.txt), [CTest](FAZ-16-ctest.txt) |
| TypeScript/Vite, Vitest, planlama/kinematik/fizik ve masaüstü regresyonu | Önceki fazlar korunur | Derleme geçti; 19 dosya/91 Vitest, 17/17 planlama, 12/12 kinematik, 11/11 fizik, tam Electron regresyonu; büyük JS paket uyarısı | PASS, paket uyarılı | [Derleme](FAZ-16-build.txt), [Vitest](FAZ-16-vitest.txt), [planlama](FAZ-16-planning-regression.txt), [kinematik](FAZ-16-kinematics-regression.txt), [fizik](FAZ-16-physics-unit.txt), [Electron](FAZ-16-electron.txt) |
| Saatler/günler boyunca bellek kararlılığı ve gerçek zamanlılık | Uzun kontrollü koşular, sistem yükü ve bağımsız zaman sınırı ölçümleri | Yalnız 60 s gözlem var; RSS artışının kesin nedeni ve uzun vade davranışı bilinmiyor | BLOCKED, daha uzun tanı | [RSS gözlemi](FAZ-16-benchmark-raw.json), [sözleşme](../docs/FAZ-16-PERFORMANS.md) |
| Gerçek KRC2/KRC4, PROFINET/TCP uygulama gecikmesi, fiziksel altı robot senkronu | Belgeli saha protokolü ve bağımsız ölçüm | Gerçek robot ağına erişim veya hareket testi yapılmadı | BLOCKED, saha kapsamı | [Sözleşme](../docs/FAZ-16-PERFORMANS.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki ölçüm tablosu ve kapsam uyarıları görülür | Kullanıcı gözlemi henüz yok | PENDING | Aşağıdaki adımlar |

Bu p95 ve p99 değerleri garanti edilen üst sınırlar değildir. Windows zamanlayıcısı, arka plan yükü ve sürüm değişimleri sonuçları etkiler. 12/24 eşdeğer satırları kullanıcının en fazla altı robot sınırını değiştirmez. 60 s RSS artışı sürüyor; yalnız çöp toplama sonrası JS heap'in yaklaşık sabit kalması nedeni kanıtlamaz.

## Kullanıcı masaüstü deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 16 · EN FAZLA 6 ROBOT`; on dördüncü **Performans** sekmesini seçin.
2. **6 robot → 100 örnek → Bu bilgisayarda ölç**: üç gecikme satırı, 11 RSS/heap satırı ve ölçülen CPU/duvar süreleri görünmeli. Değerler bilgisayarın anlık yüküne göre değişecektir; rapordaki sayılarla bire bir eşitlik beklenmez.
3. **3 robot**, ardından **1 robot** ile tekrarlayın. Robot sayısı listesinde 7/12/24 bulunmamalı. Robotlar sekmesine geçip dönün; son seçiminiz korunmalı.
4. Fizik satırındaki `5 ms` model adımı ile µs cinsinden hesaplama süresinin farklı anlamlarını ve alttaki gerçek zamanlılık uyarısını kontrol edin.

Beklenmeyen arayüz veya ölçüm hatasını paylaşırsanız inceleyebilirim. Faz 17'ye geçmeden önce bu kullanıcı deneyi ve açık RSS bulgusunun değerlendirilmesi gerekir.
