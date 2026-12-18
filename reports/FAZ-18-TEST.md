# Faz 18 bağımsız test raporu — bağımsız doğrulama

17 Aralık 2026. **Karar:** Sabit örnek URDF üzerindeki bağımsız Eigen/Pinocchio hesap karşılaştırması **PASS**. Lisanslı simülatör karşılaştırması, gerçek model/kalibrasyon ve saha risk kabulü **BLOCKED**. Kullanıcı deneyi **PENDING**. Faz 18 saha kabulü kapatılmadı.

Test değerlendirmesi geliştirme raporundan bağımsız olarak [C++ zinciri](../core/verification/eigen_fk_cli.cpp), [Python karşılaştırıcı](../core/verification/compare_reference.py), [sabit senaryo](../scenarios/phase18-reference-six.json) ve [Faz 18 gereksinimleri](../prompts/FAZ-18-TEST.md) incelenerek yapıldı. Karşılaştırılan iki matematik uygulaması ortak örnek geometriyi kullandığından gerçek robotla model farkını ölçemez. Ölçüm belirsizliği ve açık varsayımlar [teknik belgede](../docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md) ayrıldı.

## Altı robot örneğinin ölçülen farkları

Farklar `base_link→tool0` konum normu, 3×3 dönme matrisi Frobenius normu ve örnek dünya TCP konum normudur. Sayısal kabul eşikleri sırasıyla `1e-10 m`, `1e-10`, `1e-10 m`dir; fiziksel robot toleransı değildir.

| Robot | Baz TCP konum farkı (m) | Dönme matrisi farkı | Dünya TCP farkı (m) | Karar |
|---|---:|---:|---:|---|
| R01 | 0 | 7,041364024523884e-17 | 0 | PASS |
| R02 | 0 | 5,474694946709484e-17 | 0 | PASS |
| R03 | 0 | 1,1443916996305594e-16 | 0 | PASS |
| R04 | 0 | 1,594436429147036e-16 | 0 | PASS |
| R05 | 0 | 1,3597399555105182e-16 | 0 | PASS |
| R06 | 0 | 1,4752290795525882e-16 | 0 | PASS |

Sayılar [ham JSON çıktısından](FAZ-18-comparison.json) alındı; yuvarlanmış tabloda sıfır görünen konum farkları JSON'da da `0.0`dır. Bu gözlem iki hesap kodunun aynı örnek geometri üzerindeki sonucudur.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Hash ile sabit altı farklı eklem vektörü; Pinocchio URDF ↔ ayrı Eigen zinciri | Her robotun yerel poz/yönelim ve dünya TCP hatası sayısal eşikte; `physicalValidation=false` | Altı robot PASS, maksimum konum `0 m`, matris farkı `1,5944e-16`, dünya `0 m`; fiziksel doğrulama `false` | PASS, yalnız örnek model | [JSON](FAZ-18-comparison.json), [4 birim testi](FAZ-18-verification-unit.txt) |
| Eigen konumuna kasıtlı `0,001 m` hata | Karşılaştırıcı FAIL üretir | `decision:FAIL`, konum farkı eşiği aştı | PASS | [Birim testleri](FAZ-18-verification-unit.txt) |
| Eigen yönelimine kasıtlı yaklaşık `0,001 rad` dönme | Karşılaştırıcı FAIL üretir | `decision:FAIL`, matris farkı eşiği aştı | PASS | [Birim testleri](FAZ-18-verification-unit.txt) |
| İstek alanına `write:true`, `robotCount:7`, `command:move`, farklı senaryo veya yanlış fixture hash | Kesin ret, robot/yazma yolu yok | Birim testlerinde ret; CLI `write:true` için hata JSON'u ve çıkış kodu 2 | PASS | [Birim testleri](FAZ-18-verification-unit.txt), [CLI ret kaydı](FAZ-18-reject.txt) |
| Windows kullanıcı başlatıcısı | Derlenmiş ortamda aynı sürüm 1 sonucu | `DENE-FAZ18.cmd --no-pause` çıkış kodu 0; `decision:PASS`, `physicalValidation:false` | PASS, otomatik çalışma | [Komut çıktısı](FAZ-18-user-run.txt) |
| Temiz CMake/Ninja ve CTest | Hesaplayıcı derlenir, önceki C++ sözleşmeleri geçer | 11/11 derleme, 4/4 CTest | PASS | [Yapılandırma](FAZ-18-core-config.txt), [derleme](FAZ-18-core-build.txt), [CTest](FAZ-18-ctest.txt) |
| Desktop TypeScript/Vite, Vitest ve Phase 17 Electron regresyonu | Önceki uygulama davranışı korunur | Derleme PASS, 97/97 Vitest, altı yuvalı read-only Electron testi PASS | PASS; paket boyutu uyarısı | [Derleme](FAZ-18-build.txt), [Vitest](FAZ-18-vitest.txt), [Electron](FAZ-18-electron-regression.txt) |
| Önceki Python planlama/kinematik/fizik testleri | Önceki sayısal modeller geçer | 17/17, 12/12, 11/11 PASS | PASS | [Planlama](FAZ-18-planning.txt), [kinematik](FAZ-18-kinematics.txt), [fizik](FAZ-18-physics.txt) |
| Lisanslı KUKA.OfficeLite veya RoboDK ile aynı robot modeli/projesi | İkinci üretici/üçüncü taraf simülatörle poz/yönelim farkı ve sürüm kaydı | Kullanıcı bu araçların henüz olmadığını bildirdi; proje/model yok | BLOCKED | [Gereksinim](../prompts/FAZ-18-GELISTIRME.md), [teknik belge](../docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md) |
| Gerçek R01–R06 model/MADA, baz/TCP kalibrasyonu ve ölçüm belirsizliği | Her robot için bağımsız ölçüm ve belirsizlik raporu | Gerçek kontrolör/model verisi ve fiziksel ölçüm yok; sayısal `1e-10` eşik saha doğruluğuna taşınamaz | BLOCKED | [Faz 17 saha durumu](FAZ-17-TEST.md), [belirsizlik tablosu](../docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md) |
| Gerçek hücre risk değerlendirmesi ve altı robot senkron kabulü | Yetkili saha incelemesi, ağ/zaman ve emniyet kanıtı | Saha donanımı, protokol ve yetkili mühendis incelemesi yok; yalnız kabul planı hazır | BLOCKED | [Risk/kabul planı](../docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md) |
| Kullanıcının Faz 18 çevrimdışı deneyi | [DENE-FAZ18.cmd](../DENE-FAZ18.cmd) ile `PASS`, `physicalValidation:false`, altı satır | Otomatik çalıştırma geçti; kullanıcı gözlemi henüz yok | PENDING | [Komut çıktısı](FAZ-18-user-run.txt) |

Eski tüm masaüstü akışlarını dolaşan Electron betiği geçmiş faz ekranlarını ve ölçüm çıktılarını yeniden yazdığı için bu turda çalıştırılmadı. Faz 17'nin read-only akışı ve genel Vitest regresyonu yeniden çalıştırıldı. Böylece tüm geçmiş UI ekranlarının yeniden doğrulandığı iddia edilmiyor.

## Kullanıcı deneyi

[DENE-FAZ18.cmd](../DENE-FAZ18.cmd) dosyasına çift tıklayın. Çıktıda `robotCount:6`, `sampleCount:6`, `decision:"PASS"` ve `physicalValidation:false` görünmeli. Bu testin hiçbir robot IP'sine bağlanmadığını ve yalnız örnek URDF'yi kullandığını göz önünde tutun. Beklenmeyen hata veya farklı sonucu paylaşın.

Faz 18'in saha kısmı açık: gerçek model ve ölçüm kanıtı olmadan fiziksel doğruluk veya emniyet kabulü verilmedi.
