# Faz 13 geliştirme raporu

16 Aralık 2026 | Windows | MuJoCo 3.6.0 | Electron 39.8.10 | GNU C++ 16.2.0

## Plan ve teslimat

Faz 12'nin örnek parça geometrisinden sonra, gerçek robot verisi bulunmadığı için **sabit kavrayıcı yüzeyleri ve serbest 1 kg kutu** ile MuJoCo kavrama fiziği kuruldu. İki ve altı kavrayıcı denenir. İdeal çoklu rijit bağ (`weld`) ile sürtünmeli yumuşak temas ayrı çözülür; kütle merkezi kayması ve tüm kavrayıcıların bırakılması denenir. Çelişkili rijit hedef, fizik çözümünden önce reddedilir. Model parametreleri ve kısıtlar [teknik sözleşmede](../docs/FAZ-13-KAVRAMA.md).

[grip_fixture.py](../core/physics/grip_fixture.py), hash ile sabitlenen [senaryodan](../scenarios/phase13-grip-fixture.json) MuJoCo MJCF oluşturur. 5 ms adımla 1,5 s çalıştırır; altı tutarlı zaman damgasında parça pozu, temas sayısı, pad başına dünya kuvveti ve parça kütle merkezine göre moment, pad/parça referans farkı ve rijit moddaki eşitlik çözücü çarpanlarını üretir. Fizik alt süreci ağ veya robot I/O kullanmaz.

[grip.cjs](../apps/desktop/grip.cjs) ve yeni IPC kanalı yalnız `2|6` kavrayıcı ve beş sabit modu kabul eder; 7 robot, yabancı çerçeve, fazla alan/yazma ve bilinmeyen komut reddedilir. [GripPanel.tsx](../apps/desktop/src/GripPanel.tsx) on birinci **Taşıma fiziği** sekmesinde MuJoCo örnek karelerini Three.js ile gösterir; kuvvet ve `weld` çarpanlarını ayrı sütunlara koyar. Gizlenince WebGL kaynağı temizlenir. Bu ekran MuJoCo'nun fizik hesaplarının önizlemesidir; hareketli robot kolu simülasyonu değildir.

## Son örnek gözlemleri

| Deney, t=1,5 s | Parça Z | En büyük pad/parça referans farkı | Kuvvet/kısıt gözlemi |
|---|---:|---:|---|
| 2 rijit `weld` | 0.549946 m | 0.054 mm | 12 eşitlik satırı; temas yok; her weld'in dikey çözücü çarpanı yaklaşık 4.905 |
| 2 sürtünmeli temas | 0.547777 m | 2.223 mm | Her pad yaklaşık 4.905 N dikey, 14.440 N normal; toplam 9.810 N |
| 2 temas, COM +30 mm | 0.547788 m | 2.429 mm | Sol/sağ dikey pay 4.825/4.985 N |
| 6 rijit `weld` | 0.549982 m | 0.018 mm | 36 eşitlik satırı; temas yok; her weld'in dikey çarpanı yaklaşık 1.635 |
| 6 sürtünmeli temas | 0.549259 m | 0.741 mm | Her pad yaklaşık 1.635 N dikey, 14.440 N normal; toplam 9.810 N |
| 6 temas, COM +30 mm | 0.549259 m | 0.812 mm | Üç sol pad yaklaşık 1.610 N, üç sağ pad 1.660 N dikey |
| 2/6 pad bırakma, t=0,5 s'den sonra | 0.049494 m | 500.506 mm | 1,5 s'de pad kuvveti 0, zemin teması var |

Tam sayısal örnekler [hesap izinde](FAZ-13-trial.json). İlk temas ayarında 5 mm başlangıç iç içe geçme ve yüksek temas sertliği yaklaşık 5,47 kN yapay normal kuvvet oluşturdu; son modelde iç içe geçme 0,5 mm, `solref` 0,05 s seçildi. Son normal kuvvet yaklaşık 14,44 N/pad; bu değer de yalnız örnek modelin sonucudur, gerçek gripper kuvveti değildir. Kütle merkezi kaymasında temas momentleri hesaplandı; durağan son örnekte toplam momentin normu 0,001 Nm altında test edildi. İdeal modun `weld` çarpanları fiziksel yük paylaşımı kabul edilmez.

## Çalıştırılan doğrulamalar

- `pnpm build`: TypeScript/Vite PASS; büyük JS paket uyarısı — [kayıt](FAZ-13-build.txt).
- `pnpm test`: 16 dosya, 65 test PASS — [kayıt](FAZ-13-vitest.txt).
- `python -m unittest discover -s core/physics -p 'test*.py' -v`: 5 yeni kavrama + 3 önceki fizik, 8/8 PASS — [kayıt](FAZ-13-physics-unit.txt).
- Planlama 11/11 ve kinematik 12/12 PASS — [planlama](FAZ-13-planning-regression.txt), [kinematik](FAZ-13-kinematics-regression.txt).
- Temiz `cmake -S core -B core/build-phase13-clean -G Ninja`, derleme ve `ctest`: 9/9 derleme, 4/4 test PASS — [yapılandırma](FAZ-13-core-config.txt), [derleme](FAZ-13-core-build.txt), [CTest](FAZ-13-ctest.txt).
- `node desktop-integration.cjs`: Faz 03–13 Electron akışı, yeni sekme, 2/6 temas/rijit/loss/COM/ret ve öncekilerin regresyonu PASS — [kayıt](FAZ-13-electron.txt).

## Değişen dosyalar

`core/physics/grip_fixture.py`, `core/physics/test_grip_fixture.py`, `scenarios/phase13-grip-fixture.json`, `apps/desktop/grip.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/src/GripPanel.tsx`, `apps/desktop/src/grip.test.ts`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/desktop-integration.cjs`, `.gitignore`, `README.md`, `docs/MIMARI.md`, `docs/SENKRONIZASYON.md`, `docs/GUNCEL-UYGULAMA-PLANI.md`, `docs/FAZ-13-KAVRAMA.md`, `reports/ARAYUZ-GECIS-TEST.md` ve Faz 13 rapor/kanıt dosyaları.

## Açık sorunlar

Pad'ler sabittir; robot kolu, aktüatör, hareketli taşıma yolu, gerçek parça ve gripper malzemesi yoktur. Faz 12 TCP hedefi veya Faz 11 yörüngesi bu modele bağlanmadı. Tek pad kaybı değil, tüm pad'lerin 0,5 s'de bırakılması sınandı. Gerçek kontrolör bağlantısı, yük paylaşımı, tork, emniyet ve senkron hareket doğrulanmadı. Kullanıcının masaüstü deneyi bekleniyor.
