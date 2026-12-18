# Faz 09 ayrıntılı test raporu

15 Aralık 2026 | Windows | Electron 39.8.10 | C++20 GNU 16.2.0

**Karar:** Sanal ağ modeli ve masaüstü yazılımı için Faz 09 testleri **PASS**. Gerçek switch, KRC2/KRC4, TCP uygulama servisi ve PROFINET zamanlaması **BLOCKED, saha doğrulaması**. Kullanıcı masaüstü deneyi **PENDING**. Yazılım sonucu fiziksel robotların senkron çalıştığını göstermez.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Temiz CMake yapılandırma ve derleme | Çekirdek ve test ikilileri temiz dizinde oluşur | GNU 16.2.0; 9/9 adım | PASS | [Yapılandırma](FAZ-09-core-config.txt), [derleme](FAZ-09-core-build.txt) |
| Temiz CTest | Önceki çekirdek sözleşmeleri korunur | 4/4 test geçti | PASS | [CTest](FAZ-09-ctest.txt) |
| `robotCount=1,3,6`, `clean`, seed 42 | Robot başına 10 mesaj, tümü kabul; 2 ms gecikme; 7 robot reddi | Birim testinde 10/30/60 olay ve 10 kabul/robot; 7 reddedildi | PASS | [Birim testleri](FAZ-09-vitest.txt), [kaynak](../apps/desktop/src/network-sim.test.ts) |
| `combined`, 6 robot, seed 42 iki kez | Bütün olay izi ve sayaçlar özdeş | İki JSON yanıt derin eşit; 60 olay | PASS | [Birim](FAZ-09-vitest.txt), [Electron](FAZ-09-electron.txt), [iz](FAZ-09-trace.json) |
| `combined`, 6 robot, seed 43 | Jitter/kayıp seçimi seed 42 izinden ayrılır | Olay dizileri eşit değildi | PASS | [Birim](FAZ-09-vitest.txt) |
| `delay` ve `jitter`, seed 42 | `delay` kabul gecikmesi 8 ms; `jitter` mesajlarda 0–4 ms aralığı ve değişkenlik | 8 ms; jitter aralık ve değişkenlik kontrolü geçti | PASS | [Birim](FAZ-09-vitest.txt) |
| `loss`, `drift`, seed 42 | Robot başına 1 kayıp; 90 ms sonunda +100 ppm = 9000 ns damga farkı | Her robotta 1 kayıp ve 9000 ns | PASS | [Birim](FAZ-09-vitest.txt) |
| `reorder`, seed 42 | Sıra 3, sıra 2'den önce alınır; sıra 2 eski diye reddedilir | Her robotta 1 `rejected_stale`; kabul edilen sıralar artan | PASS | [Birim](FAZ-09-vitest.txt) |
| `combined`, 6 robot, seed 42 | Her robot 10 gönderilen = 8 kabul + 1 kayıp + 1 eski ret; sanal olay zamanı monoton | Altı robotta da sayaçlar eşitliği ve monotonluk geçti; bitiş 99.312495 ms | PASS | [Birim](FAZ-09-vitest.txt), [iz](FAZ-09-trace.json), [ekran](FAZ-09-network-experiment.png) |
| Şema 2, robot 0/7, geçersiz seed/profil, fazladan `write`, yabancı IPC çerçevesi | Tam izin listesi dışındaki istekler reddedilir | Birim ve Electron reddi geçti | PASS | [Birim](FAZ-09-vitest.txt), [Electron](FAZ-09-electron.txt) |
| Masaüstü 6 robot birleşik profil, ardından 1 robot temiz profil | 6 özet, 60 olay, 6 kayıp, 6 eski ret; sonra 1 özet, 10 olay | Sayılar ve kaynak etiketi doğrulandı; ekran alındı | PASS | [Electron](FAZ-09-electron.txt), [ekran](FAZ-09-network-experiment.png) |
| TypeScript/Vite üretim derlemesi | Arayüz ve IPC istemcisi paketlenir | Derleme geçti; büyük JS paket uyarısı var | PASS, uyarılı | [Derleme](FAZ-09-build.txt) |
| Faz 07–08 Python kinematik/fizik regresyonu | 12 + 3 test geçer | 12/12 + 3/3 geçti | PASS | [Kinematik](FAZ-09-kinematics-regression.txt), [fizik](FAZ-09-physics-regression.txt) |
| Önceki masaüstü regresyonu: 6 panel, KRL, katalog, telemetri, 3B, TCP port yoklama | Önceki işlevler sürer; TCP test sunucusu uygulama baytı almaz | Entegrasyon geçti; 0 uygulama baytı ve 0 sayfa hatası | PASS | [Electron](FAZ-09-electron.txt) |
| Gerçek robot ağı üzerinden zaman ve senkron ölçümü | Belgeli servis ve zaman damgalı saha verisi ile karşılaştırma | IP/port ve protokol doğrulama verisi/gerçek altı robot ölçümü yok | BLOCKED, saha doğrulaması | [Sözleşme](../docs/FAZ-09-SANAL-AG.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki gözlemler kullanıcı tarafından doğrulanır | Henüz kullanıcı sonucu yok | PENDING | Aşağıdaki adımlar |

İlk doğrudan kinematik Python çağrısı Windows DLL yolu olmadan durdu; doğru ortam PATH'iyle yeniden çalıştırılıp 12 test geçti. Bu durum [geliştirme raporunda](FAZ-09-DEV.md) kayıtlıdır. `combined` profilinin sayıları ölçülmüş ağ oranı değildir; kayıp sayısı ve yeniden sıralama örnek deneyde kasıtlı olarak sabittir.

## Kullanıcı deneyi

Güncel uygulama üst başlığı artık **Faz 10** gösterir; Faz 09 ağ deneyi üstteki **Ağ deneyi** sekmesinde bulunur. Aşağıdaki Faz 09 sayıları değişmedi.

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile uygulamayı açın. Üstte **Ağ deneyi** sekmesini seçin.
2. **Faz 09 · Sanal saat ve ağ kusurları** bölümünde robot sayısı `6`, profil **Birleşik kusurlar**, seed `42` seçip **Deneyi çalıştır** düğmesine basın.
3. R01–R06 için her satırda `10` gönderilen, `8` kabul, `1` kayıp, `1` eski diye ret ve son saat farkı `9.000 µs` görünmeli. Olay sayısı `60`, sanal bitiş `99.312 ms` görünmeli.
4. Olay kaydırıcısını ilerletin: kayıp ve **Eski veri reddi** olayları görünmeli. Aynı seed ile tekrar çalıştırınca aynı özet oluşmalı.
5. Profili **Temiz hat** yapıp tekrar çalıştırın. Her robotta `10` kabul, `0` kayıp ve `0` eski ret; ortalama gecikme `2.000 ms` olmalı. Robot sayısını `1` yapınca yalnız R01 ve 10 olay kalmalı.

Bu deney gerçek switch veya robot trafiği oluşturmaz. Gözlenen farklı bir sonucu paylaşırsanız kod ve rapor yeniden incelenecektir.
