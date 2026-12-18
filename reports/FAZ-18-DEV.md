# Faz 18 geliştirme raporu — bağımsız doğrulama

17 Aralık 2026. **Durum:** Örnek modelin çevrimdışı bağımsız kinematik karşılaştırması geliştirildi ve çalıştırıldı. Gerçek kontrolör doğrulaması, lisanslı simülatör karşılaştırması ve saha kabulü açık. Faz 17'nin BLOCKED saha sonucu kapatılmadı.

## Plan ve yapılan değişiklik

1. Faz 17 kabul raporu, Faz 18 istemleri, referans URDF/Pinocchio servisi, eski Eigen testi ve güvenlik sınırı incelendi. Kullanıcıdan OfficeLite/RoboDK varlığı soruldu; **henüz yok** yanıtı alındı.
2. Referans URDF'nin altı eklem öteleme/eksen dizisini ayrı C++/Eigen dönüşüm zincirinde kodladım. Aynı örnek geometri kullanılır; matematik uygulaması Pinocchio'dan ayrıdır. İlk çalıştırmada Windows Eigen CLI için MinGW DLL bulunamadı (`3221225785`); `-static` bağlama eklendi ve karşılaştırma tekrar geçti.
3. Altı farklı eklem vektörlü sabit [senaryo](../scenarios/phase18-reference-six.json) ve hash denetimi eklendi. [Sürümlü JSON CLI](../core/verification/compare_reference.py), Pinocchio `base_link→tool0` sonuçlarını Eigen ile; ayrıca dünya TCP noktalarını sabit örnek hücre düzeniyle karşılaştırır.
4. Konum ve dönme matrisi hata enjeksiyonları karşılaştırıcının `FAIL` verdiğini test eder. İsteğe robot sayısı, dosya yolu veya `write` eklenemez. [DENE-FAZ18.cmd](../DENE-FAZ18.cmd) kullanıcı denemesi için eklendi.
5. [Teknik sözleşme, belirsizlik ve saha risk planı](../docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md), [test stratejisi](../docs/TEST-STRATEJISI.md) ve README güncellendi. Saha riskleri için puan uydurulmadı; gereken kanıtlar yazıldı.

## Değişen dosyalar

- `core/CMakeLists.txt`, `core/verification/eigen_fk_cli.cpp`: ayrı Eigen hesaplayıcı.
- `core/verification/compare_reference.py`, `test_compare_reference.py`: sürümlü karşılaştırma ve hata enjeksiyonu testleri.
- `scenarios/phase18-reference-six.json`: altı robot için örnek eklem vektörleri.
- `DENE-FAZ18.cmd`: Windows kullanıcı deneyi.
- `docs/FAZ-18-BAGIMSIZ-DOGRULAMA.md`, `docs/TEST-STRATEJISI.md`, `README.md`: kapsam ve sınırlamalar.

## Çalıştırılan komutlar

| Komut | Gözlenen sonuç | Kanıt |
|---|---|---|
| `cmake -S core -B core/build-phase18-clean -G Ninja` ve `cmake --build core/build-phase18-clean` | Temiz yapılandırma, 11/11 derleme adımı | [Yapılandırma](FAZ-18-core-config.txt), [derleme](FAZ-18-core-build.txt) |
| `ctest --test-dir core/build-phase18-clean --output-on-failure` | 4/4 CTest PASS | [CTest](FAZ-18-ctest.txt) |
| `.pixi` Python ile `core/verification/test_compare_reference.py` | 4/4 test PASS; gerçek karşılaştırma, konum/yönelim hata enjeksiyonu ve sözleşme reddi | [Birim testleri](FAZ-18-verification-unit.txt) |
| Sürüm 1 JSON isteği → `compare_reference.py` | Altı örnek için `decision:PASS`, `physicalValidation:false`; maksimum konum `0 m`, matris normu `1,594436429147036e-16`, dünya TCP `0 m` | [Tam JSON](FAZ-18-comparison.json) |
| Fazladan `write:true` içeren CLI isteği | `invalid_comparison_request`, çıkış kodu 2 | [Ret kaydı](FAZ-18-reject.txt) |
| `cmd /c DENE-FAZ18.cmd --no-pause` | Çıkış kodu 0, aynı altı satırlı PASS yanıtı | [Kullanıcı komutu kaydı](FAZ-18-user-run.txt) |
| `pnpm build`, `pnpm test` | Derleme PASS, 20 dosya / 97 Vitest PASS; büyük JS paket uyarısı devam | [Derleme](FAZ-18-build.txt), [Vitest](FAZ-18-vitest.txt) |
| `.pixi` Python önceki planlama/kinematik/fizik testleri | 17/17, 12/12, 11/11 PASS | [Planlama](FAZ-18-planning.txt), [kinematik](FAZ-18-kinematics.txt), [fizik](FAZ-18-physics.txt) |
| `node phase17-integration.cjs` | Altı yuva, read-only IPC, ağ bağlantısız fizibilite regresyonu PASS | [Electron](FAZ-18-electron-regression.txt) |

## Varsayımlar ve açık konular

- İki hesap **aynı örnek URDF geometrisini** kullanır. Sayısal fark, bağımsız saha ölçümü veya robot doğruluğu değildir. Fiziksel baz/TCP kalibrasyonu, gerçek model/MADA, yük ve ağ zaman ölçümleri yoktur; bunların belirsizliği hesaplanamaz.
- Kullanıcı OfficeLite/RoboDK'nın henüz olmadığını bildirdi; bu araçlarla karşılaştırma BLOCKED.
- Gerçek R01–R06 belgeleri ve yetkili saha mühendisliği incelemesi Faz 17'den beri eksik; saha risk değerlendirmesi ve robot kabulü BLOCKED.
- Faz 18 CLI sonucu masaüstü uygulamasında yeni bir robot bağlantısı veya hareket yeteneği açmaz. Faz 19 dağıtım/saha kabulüne geçmek için gerçek kanıt beklenir.
