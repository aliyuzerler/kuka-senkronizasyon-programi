# Faz 10 ayrıntılı test raporu

15 Aralık 2026 | Windows | Electron 39.8.10 | GNU C++ 16.2.0

**Karar:** Sanal grup bariyeri, ortak başlangıç ve iptal için Faz 10 yazılım testleri **PASS**. Gerçek R01–R06 kontrolörlerinin hazır sinyali ve fiziksel başlangıç eşzamanı **BLOCKED, saha doğrulaması**. Kullanıcı masaüstü deneyi **PENDING**. Bu faz gerçek robotlara komut göndermez.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| Temiz CMake yapılandırma/derleme | Çekirdek ve test ikilileri temiz dizinde oluşur | GNU 16.2.0; 9/9 derleme adımı | PASS | [Yapılandırma](FAZ-10-core-config.txt), [derleme](FAZ-10-core-build.txt) |
| Temiz CTest | Önceki çekirdek sözleşmeleri sürer | 4/4 geçti | PASS | [CTest](FAZ-10-ctest.txt) |
| `normal`, 1/3/6 robot | Son hazırdan sonra tek bariyer ve tek ortak başlangıç; 100 ms sonra bitiş | 1: 10/25/125 ms; 3: 20/35/135 ms; 6: 35/50/150 ms; tüm robotlar `completed` | PASS | [Birim](FAZ-10-vitest.txt), [kaynak](../apps/desktop/src/coordination.test.ts) |
| `normal`, 6 robot, aynı istek iki kez | Tam JSON izi deterministik | İki yanıt derin eşit; [sabit iz](FAZ-10-normal-trace.json) üretildi | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| `delayed_ready`, R06 80 ms | Bariyer gecikene kadar kapalı; ortak başlangıç 95 ms | Bariyer 80, başlangıç 95, bitiş 195 ms | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| `missing_ready`, R06 sinyali yok | Bariyer ve başlangıç olmaz; 100 ms'de tüm grup iptal | 5 hazır, `ready_timeout`, tüm 6 robot `cancelled`, başlangıç `null` | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| `duplicate_ready`, R01 10 ve 12 ms | Tekrar mesajı ikinci kez sayılmaz; 50 ms başlangıcı değişmez | Bir `duplicate_ignored`, 6 benzersiz hazır, başlangıç 50 ms | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| `timeout`, R06 120 ms | 100 ms'de iptal; geç hazır yok sayılır | `ready_timeout`, 120 ms olayı `ignored_after_cancel`, başlangıç `null` | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| `group_cancel`, 6 robot | Bariyer 35, plan 50; 45 ms iptal; 50 ms gerçek başlangıç olmaz | `cancelTimeNs=45 ms`, `scheduledStartTimeNs=50 ms`, `commonStartTimeNs=null`, tamamlama yok | PASS | [Birim](FAZ-10-vitest.txt), [iptal izi](FAZ-10-group-cancel-trace.json), [ekran](FAZ-10-cancel.png) |
| 7 robot, sürüm 2, `move`, `host`, `write`, yabancı IPC çerçevesi, fazladan argüman | Sürümlü tam izin listesi dışındakiler reddedilir | Birim ve Electron ret kontrolleri geçti | PASS | [Birim](FAZ-10-vitest.txt), [Electron](FAZ-10-electron.txt) |
| Koordinasyon sekmesi, 6 normal ve 6 iptal | Sadece seçili sekme görünür; altı zaman çizgisi ve olay listesi; iptal görünür | Ekran görüntüleri ve olay sayıları doğrulandı | PASS | [Normal](FAZ-10-normal.png), [iptal](FAZ-10-cancel.png), [Electron](FAZ-10-electron.txt) |
| TypeScript/Vite üretim derlemesi | Yeni sekme ve IPC istemcisi paketlenir | Derleme geçti; büyük JS paket uyarısı var | PASS, uyarılı | [Derleme](FAZ-10-build.txt) |
| Faz 07–08 Python regresyonu | 12 kinematik + 3 fizik testi geçer | 12/12 + 3/3 geçti | PASS | [Kinematik](FAZ-10-kinematics-regression.txt), [fizik](FAZ-10-physics-regression.txt) |
| Faz 03–09 masaüstü regresyonu | Önceki paneller, KRL, katalog, telemetri, 3B, ağ deneyi sürer | Electron entegrasyonu geçti; TCP test sunucusu 0 uygulama baytı aldı; sayfa hatası yok | PASS | [Electron](FAZ-10-electron.txt) |
| Gerçek altı robotun ortak başlatması | Belgeli hazır sinyali, doğrulanmış saat ve sahada ölçülen hareket başlangıcı | Gerçek kontrolör protokolü ve ölçüm verisi yok | BLOCKED, saha doğrulaması | [Sözleşme](../docs/FAZ-10-ZAMAN-KOORDINASYONU.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki çıktılar kullanıcı tarafından teyit edilir | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

İlk TypeScript üretim derlemesi yeni testteki tip açıklaması nedeniyle durdu; tip düzeltildikten sonra 54 birim testi ve üretim derlemesi geçti. Yazılımın aynı sanal başlangıç damgasını vermesi fiziksel hareket farkı ölçümü değildir.

## Kullanıcı deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 10 · EN FAZLA 6 ROBOT` ve **Koordinasyon** sekmesi görünmeli.
2. Koordinasyon sekmesinde `6` robot ve **Normal** seçip **Zaman çizelgesini hesapla** düğmesine basın. Bariyer `35 ms`, ortak başlangıç `50 ms`, tamamlama `150 ms`; altı çizgide ortak başlangıç işaretleri hizalı olmalı.
3. **Geciken hazır sinyali**: bariyer `80 ms`, başlangıç `95 ms`, bitiş `195 ms` olmalı.
4. **Eksik hazır sinyali**: son durum iptal, hazır `5/6`, ortak başlangıç `—` olmalı. **Tekrar hazır mesajı** olay listesinde `Tekrar yok sayıldı` görünmeli.
5. **Zaman aşımı**: 120 ms'deki geç sinyal `İptal sonrası yok sayıldı` olmalı. **Grup iptali**: bariyer `35 ms`, iptal `45 ms`, ortak başlangıç `—`; altı iptal işareti görünmeli.

Bu deney yalnız sanal durum geçişidir; gerçek KRC2/KRC4 haberleşmesi, koordineli hareket veya emniyet kabulü değildir. Beklenmeyen sonucu paylaşırsanız kod ve rapor yeniden incelenecektir.
