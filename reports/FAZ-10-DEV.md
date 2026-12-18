# Faz 10 geliştirme raporu

15 Aralık 2026 — sanal hazır bariyeri ve ortak zaman çizelgesi.

## Başlangıç ve plan

[Faz 09 kabul raporunda](FAZ-09-TEST.md) sanal ağ modeli PASS, gerçek kontrolör ağı saha doğrulaması BLOCKED idi. Faz 10 geliştirme/test istemleri, sanal kontrolör durum makinesi ve `docs/SENKRONIZASYON.md` okundu. Mevcut C++ `SimRobotAdapter` bağlan/hazır/başlat/tamamla geçişlerini tekil robot düzeyinde sağlıyor; çoklu robot bariyeri henüz yoktu. Bu fazda ağ ve hareket komutu eklemeden ayrı bir deterministik grup koordinatörü kuruldu.

1. Robot sayısını 1–6 ile ve sanal saatleri tam sayı nanosaniyeyle sınırla.
2. İlk hazır mesajını tek say, tüm robotlar hazır olmadan bariyeri ve başlangıcı açma.
3. Gecikme, eksik/tekrar hazır, zaman aşımı ve grup iptali için ayrı senaryolar üret.
4. Ortak zaman çizelgesi, sürümlü IPC, örnek istekler, masaüstü sekmesi ve otomatik testler ekle.
5. Temiz derleme, önceki faz regresyonu ve bağımsız test raporu tamamla.

## Uygulama

- [Sanal koordinatör](../apps/desktop/coordination.cjs), her robotu `waiting → ready → running → completed` veya `cancelled` durumuna geçirir. Bariyer, son hazır sinyali kabul edilmeden açılmaz. Tek ortak başlangıç olayı aynı damgada bütün sanal robotlara uygulanır.
- Hazır son tarihi 100 ms, bariyerden başlangıca 15 ms, sanal çalışma süresi 100 ms örnek değerlerdir. Normal 6 robot örneği 35 ms bariyer, 50 ms başlangıç, 150 ms tamamlama üretir. Bu sayılar saha ölçümü değildir.
- Yinelenen hazır mesajı `duplicate_ignored`, iptal sonrası hazır veya başlangıç `ignored_after_cancel` olarak olay izine kaydedilir. İptalde `scheduledStartTimeNs` kalabilir; gerçekleşen `commonStartTimeNs` `null` olur.
- [IPC](../apps/desktop/ipc.cjs) yalnız uygulamanın ana çerçevesinden tam dört alanlı `coordinate_virtual` isteğini kabul eder. Adres, port, hareket veya yazma alanları reddedilir. [Sözleşme](../docs/FAZ-10-ZAMAN-KOORDINASYONU.md) ve [örnek istekler](../scenarios/phase10-normal.json) eklendi.
- [Koordinasyon sekmesi](../apps/desktop/src/CoordinationPanel.tsx), 1–6 robotun hazır, ortak başlangıç, bitiş veya iptal işaretlerini ve sanal olay listesini gösterir. Üst gezinme artık sekiz bölümlüdür.
- [Normal olay izi](FAZ-10-normal-trace.json) SHA-256 `218743694C7E0D1FFF3D628DA509FEEF1B2717B2252B5E9F66EE326957B1DC03`; [iptal izi](FAZ-10-group-cancel-trace.json) SHA-256 `FC7FAB65E06C8C4E16167565DAD01C4ECB7ADA37F2AA284C2E0255AEB1985D13`.

## Çalıştırılan komutlar

| Komut | Sonuç | Kanıt |
|---|---|---|
| `cmake -S core -B core/build-phase10-clean -G Ninja -DCMAKE_BUILD_TYPE=Release` | PASS | [Yapılandırma](FAZ-10-core-config.txt) |
| `cmake --build core/build-phase10-clean` | PASS, 9/9 adım | [Derleme](FAZ-10-core-build.txt) |
| `ctest --test-dir core/build-phase10-clean --output-on-failure` | PASS, 4/4 | [CTest](FAZ-10-ctest.txt) |
| `pnpm test` | PASS, 13 dosyada 54 test | [Vitest](FAZ-10-vitest.txt) |
| `pnpm build` | PASS, TypeScript/Vite | [Derleme](FAZ-10-build.txt) |
| `node desktop-integration.cjs` | PASS, Faz 10 ve önceki masaüstü akışları | [Electron](FAZ-10-electron.txt), [normal ekran](FAZ-10-normal.png), [iptal ekranı](FAZ-10-cancel.png) |
| `.pixi/envs/default/python.exe -m unittest -v test_reference_service` (`Library/bin` PATH önde) | PASS, 12/12 | [Kinematik](FAZ-10-kinematics-regression.txt) |
| `.pixi/envs/default/python.exe -m unittest -v test_drop_fixture` | PASS, 3/3 | [Fizik](FAZ-10-physics-regression.txt) |

İlk `pnpm build` yeni test dosyasındaki eksik TypeScript tip açıklaması nedeniyle durdu. Tip düzeltildi, 54 test ve nihai üretim derlemesi tekrar geçti. Vite ana JS paketinin 500 kB üstünde olması uyarısı sürüyor; bu fazın derleme başarısızlığı değildir.

## Değişen dosyalar

Yeni: `apps/desktop/coordination.cjs`, `apps/desktop/src/CoordinationPanel.tsx`, `apps/desktop/src/coordination.test.ts`, `scenarios/phase10-normal.json`, `scenarios/phase10-group-cancel.json`, `docs/FAZ-10-ZAMAN-KOORDINASYONU.md`, `reports/FAZ-10-DEV.md`, `reports/FAZ-10-TEST.md`, normal/iptal olay izleri, test kayıtları ve ekran görüntüleri.

Güncellenen: `apps/desktop/ipc.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/main.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/desktop-integration.cjs`, `docs/SENKRONIZASYON.md`, `docs/MIMARI.md`, `README.md`, `.gitignore`, `reports/ARAYUZ-GECIS-TEST.md`.

## Varsayımlar ve açık konular

Hazır zamanları, son tarih ve 100 ms çalışma süresi sanal deney girdileridir. Koordinatör C++ sanal robot durumlarının yerine gerçek kontrolör durumları kullanmaz; bu fazdaki grup modeli Electron ana sürecinde ayrı çalışır. Gerçek KRC2/KRC4 servis belgeleri, gerçek robotların hazır sinyali, ortak saat eşlemesi, hareket başlangıç ölçümü ve bağımsız emniyet doğrulaması yoktur. Masaüstü deneyi kullanıcı tarafından henüz teyit edilmedi.
