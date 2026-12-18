# Faz 09 geliştirme raporu

15 Aralık 2026 — Sanal saat ve soyut ağ mesajları.

## Başlangıç ve plan

[Faz 08 kabul raporu](FAZ-08-TEST.md) incelendi. Referans yazılım testleri geçmişti; gerçek robot telemetrisi ve saha doğrulaması açıktı. Faz 09 geliştirme/test istemleri, `docs/SENKRONIZASYON.md`, Electron IPC sınırı ve önceki sanal senaryolar incelendi.

1. Duvar saatinden bağımsız, seed'li olay üreteci kur; robot sayısını 1–6 ile sınırla.
2. Gecikme, jitter, mesaj kaybı, cihaz damgası kayması ve yeniden sıralamayı ölçülebilir ayrı profiller olarak uygula.
3. Alıcıda robot başına en son kabul edilen sıra numarasını tutup eski örneği reddet.
4. Sürümlü, tam alan doğrulamalı IPC, masaüstü paneli, örnek senaryo ve otomatik test ekle.
5. Temiz derleme, önceki faz regresyonları, masaüstü entegrasyonu ve ayrıntılı test raporu üret.

## Uygulama

- [Saf ağ modeli](../apps/desktop/network-sim.cjs) 10 mesaj/robot ve 10 ms örnek dönem kullanır. Zamanlar tam sayı nanosaniyedir. Olaylar sanal saate göre sıralanır; gerçek soket açılmaz.
- Seed'li 32 bit üreteç jitter ve robot başına bir kayıp konumu belirler. Yeniden sıralamada sıra 2 geç gelir ve sıra 3 kabul edildikten sonra eski sayılarak reddedilir. Cihaz saati +100 ppm profili alım saatini değiştirmez.
- [IPC sınırı](../apps/desktop/ipc.cjs), yalnız ana uygulama çerçevesinden tam şemalı `network_experiment` isteğini kabul eder. [Masaüstü paneli](../apps/desktop/src/NetworkExperimentPanel.tsx) 1–6 robot, profil, seed, robot özeti ve olay kaydırıcısını gösterir.
- [Sürüm 1 sözleşmesi](../docs/FAZ-09-SANAL-AG.md), [örnek istek](../scenarios/phase09-network-combined.json) ve [tam örnek olay izi](FAZ-09-trace.json) eklendi. İz SHA-256: `EE483B110690E69FCA87A1AA404527C5A5CA86A14CD4DF0D70830DC699417292`.
- `README.md`, mimari ve senkronizasyon belgeleri, masaüstü Faz 09 etiketi güncellendi. Faz 06 fiziksel eklem/TCP/I/O alanları yine gerçek ölçüm gibi kullanılmaz.

## Komutlar ve sonuçlar

| Komut | Sonuç | Kanıt |
|---|---|---|
| `cmake -S core -B core/build-phase09-clean -G Ninja -DCMAKE_BUILD_TYPE=Release` | PASS, GNU C++ 16.2.0 ile temiz yapılandırma | [Kayıt](FAZ-09-core-config.txt) |
| `cmake --build core/build-phase09-clean` | PASS, 9/9 derleme adımı | [Kayıt](FAZ-09-core-build.txt) |
| `ctest --test-dir core/build-phase09-clean --output-on-failure` | PASS, 4/4 | [Kayıt](FAZ-09-ctest.txt) |
| `pnpm test` | PASS, 12 dosyada 44 test | [Kayıt](FAZ-09-vitest.txt) |
| `pnpm build` | PASS, TypeScript ve Vite | [Kayıt](FAZ-09-build.txt) |
| `node desktop-integration.cjs` | PASS, Faz 09 ve önceki masaüstü işlevleri | [Kayıt](FAZ-09-electron.txt), [ekran](FAZ-09-network-experiment.png) |
| `.pixi/envs/default/python.exe -m unittest -v test_reference_service` (`Library/bin` PATH önde) | PASS, 12/12 | [Kayıt](FAZ-09-kinematics-regression.txt) |
| `.pixi/envs/default/python.exe -m unittest -v test_drop_fixture` | PASS, 3/3 | [Kayıt](FAZ-09-physics-regression.txt) |

İlk doğrudan Pinocchio Python çağrısı, ortamın `Library/bin` DLL yolu olmadan çıkış kodu `-1066598273` ile durdu. Uygulamanın kullandığı ortam yolu öne alınıp aynı 12 test yeniden çalıştırıldı ve geçti; ürün kodu değiştirilmedi. Vite 500 kB üstü ana JS paketi için performans uyarısı verdi; derleme başarısızlığı değildir.

## Değişen dosyalar

Yeni: `apps/desktop/network-sim.cjs`, `apps/desktop/src/NetworkExperimentPanel.tsx`, `apps/desktop/src/network-sim.test.ts`, `scenarios/phase09-network-combined.json`, `docs/FAZ-09-SANAL-AG.md`, `reports/FAZ-09-DEV.md`, `reports/FAZ-09-TEST.md`, `reports/FAZ-09-trace.json` ve test kayıtları/ekran görüntüsü.

Güncellenen: `apps/desktop/ipc.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/main.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/desktop-integration.cjs`, `docs/SENKRONIZASYON.md`, `docs/MIMARI.md`, `README.md`, `.gitignore`.

## Varsayımlar ve açık konular

2 ms temel gecikme, 10 ms örnek dönemi, +100 ppm, robot başına bir kayıp ve diğer profiller yalnız örnek parametrelerdir. Saha ölçümü veya KUKA/PROFINET davranış sınırı değillerdir. Model uygulama mesajlarının teslimini gösterir; TCP yeniden iletimi ve PROFINET IO mekanizmasını taklit etmez. Gerçek kontrolör servis belgesi, saat senkronizasyonu yöntemi, switch ve NIC ölçümleri ile R01–R06 zaman damgaları henüz yoktur. Kullanıcının masaüstü deneyi de bekleniyor.
