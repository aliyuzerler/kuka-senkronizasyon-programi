# Faz 12 geliştirme raporu

16 Aralık 2026 | Windows | Electron 39.8.10 | Pinocchio 4.1.0 | GNU C++ 16.2.0

## Plan ve uygulama

Faz 11'in sanal yörüngelerinden sonra ortak dünya/parça/baz/TCP koordinat zincirini sabit örnek hücrede hesaplamak; önce iki, sonra altı robotu incelemek. Formül `Bᵢ_T_TCPᵢ = inverse(W_T_Bᵢ) × W_T_P × P_T_TCPᵢ`. Tüm girdiler metre, radyan ve doğrulanmış 3×3 dönme matrisleriyle çalışır. [Teknik sözleşme](../docs/FAZ-12-GEOMETRI.md) birimleri, varsayımları ve kapsamı açıklar.

- [part_geometry_service.py](../core/planning/part_geometry_service.py) model/yerleşim hash'lerini doğrular, her robot için dünya TCP pozunu baz hedefe dönüştürür, Pinocchio IK/FK ile nominal artığı hesaplar. İsteğe bağlı tek robot baz ötelemesi/dönmesi enjekte edilip aynı eklem sonucunun dünyadaki sapması hesaplanır. Ulaşılamayan hedef, bozuk poz veya izin listesi dışı istek reddedilir.
- [phase12-reference-part.json](../scenarios/phase12-reference-part.json), altı erişilebilir referans eklem pozundan [üretici betikle](../scenarios/build_phase12_fixture.py) türetilen sabit örnektir. Fixture SHA-256 `dd52ed38a02e38ff9c1cb0b92271200cebdd2923f44a4c85b3e8c5384607803d`.
- [part-geometry.cjs](../apps/desktop/part-geometry.cjs) Electron IPC'sini yalnız 2/6 robot ve üç sabit deneyle sınırlar: hata yok, R02 dünya X +5 mm, R02 baz yaw +2°. Model/yerleşim/fixture özeti ve yanıt kimlikleri denetlenir. Robot IP'si veya hareket komutu bu kanala bağlı değildir.
- [PartGeometryPanel.tsx](../apps/desktop/src/PartGeometryPanel.tsx) onuncu **Parça geometrisi** sekmesini ekler. Tablo baz pozunu, baz TCP hedefini, nominal ve enjekte hata değerlerini gösterir. Three.js örnek baz ve hedef noktalarını/şematik parça küpünü çizer. Gizlenen sekmenin WebGL kaynağı temizlenir.

## Sabit örneğin gözlenen çıktısı

İki robot deneyi R01–R02'yi, altı robot deneyi R01–R06'yı döndürdü. Altı nominal pozun en büyük konum artığı `1.3959894765881414e-9 m`, en büyük yönelim artığı `1.0082354446077306e-9 rad`. R02'de +5 mm dünya X baz hatası enjekte edilince `0.00500000103979226 m` konum farkı; +2° baz yaw hatasında `0.03200707930423339 m` ve `0.034906584614629796 rad` fark hesaplandı. [Tam hesap izi](FAZ-12-trial.json) kaydedildi.

Bu küçük nominal artıklar gerçek kalibrasyon başarımı değildir. Fixture'ın kavrama pozları aynı kaynaklı URDF'den erişilebilir olacak şekilde üretildi. Gerçek robot/takım/parça ölçüsü, temas, taşıma, çarpışma veya eşzamanlı hareket yoktur.

## Derleme ve test komutları

- `pnpm build`: TypeScript/Vite PASS, büyük JS paket uyarısı var — [kayıt](FAZ-12-build.txt).
- `pnpm test`: 15 dosya, 62 test PASS — [kayıt](FAZ-12-vitest.txt).
- `python -m unittest discover -s core/planning -p 'test*.py' -v`: 4 yeni geometri + 7 yörünge, 11/11 PASS — [kayıt](FAZ-12-planning-unit.txt).
- Kinematik 12/12 ve fizik 3/3 PASS — [kinematik](FAZ-12-kinematics-regression.txt), [fizik](FAZ-12-physics-regression.txt).
- Temiz `cmake -S core -B core/build-phase12-clean -G Ninja`, `cmake --build core/build-phase12-clean`, `ctest --test-dir core/build-phase12-clean --output-on-failure`: 9/9 derleme, 4/4 test PASS — [yapılandırma](FAZ-12-core-config.txt), [derleme](FAZ-12-core-build.txt), [CTest](FAZ-12-ctest.txt).
- `node desktop-integration.cjs`: Faz 03–12 arası uçtan uca akış, 2/6 hedefler, kalibrasyon farkı, 3B sekme ve sınır retleri PASS — [kayıt](FAZ-12-electron.txt).

İlk Python test koşusunda hash uyuşmazlığı testinin beklediği hata, değiştirilmiş sabit beklenen hash yüzünden daha erken sözleşme doğrulamasında çıktı; test gerçek yerleşim dosyasını geçici olarak bozacak biçimde düzeltildi ve 11/11 yeniden geçti. İlk Electron koşularından birinde önceki KRL Monaco fark görünümü hızlı kapatıldığında `no diff result available` sayfa hatası görüldü. Fark sonucu hazır sinyali eklendi ve entegrasyon testi bu sinyali bekledi; son iki tam koşu hatasız geçti. Kullanıcının KRL fark görünümünü çok hızlı kapatmasındaki davranış ayrı izleme konusudur.

## Değişen dosyalar

`core/planning/part_geometry_service.py`, `core/planning/test_part_geometry_service.py`, `scenarios/build_phase12_fixture.py`, `scenarios/phase12-reference-part.json`, `apps/desktop/part-geometry.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/PartGeometryPanel.tsx`, `apps/desktop/src/part-geometry.test.ts`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/KrlStudio.tsx`, `apps/desktop/desktop-integration.cjs`, `.gitignore`, `README.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/GUNCEL-UYGULAMA-PLANI.md`, `docs/FAZ-12-GEOMETRI.md`, `reports/ARAYUZ-GECIS-TEST.md` ve Faz 12 rapor/kanıt dosyaları.

## Açık sorunlar

Gerçek KRC2/KRC4 model, KSS ve protokol bilgisiyle saha baz/takım/parça kalibrasyonu hâlâ yok. Bu geometrik hedefler Faz 11 planlayıcıya veya Faz 10 bariyerine bağlanmadı. Gerçek robot haberleşmesi, yük paylaşımı, çarpışma ve fiziksel eşzaman ölçülmedi. Kullanıcının masaüstü denemesi bekleniyor.
