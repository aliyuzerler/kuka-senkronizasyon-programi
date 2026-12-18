# Faz 15 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows | Sanal arıza deneyi

**Karar:** Tanımlı sanal modelde dört arıza için grup iptali, olay kaydı ve deney içi yeniden başlatma kilidi **PASS**. Gerçek süreç/ağ/kontrolör arızası ile fiziksel duruş ve kalıcı emniyet kilidi **BLOCKED**. Kullanıcının masaüstü deneyi **PENDING**. [Sözleşme ve sınırlar](../docs/FAZ-15-DAYANIKLILIK.md).

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| 1/3/6 robot, `normal`, elle işlem yok | Hazır bariyeri sonrası bir başlangıç, normal tamamlama; kilit yok | 39 deneme matrisindeki üç normal çalışma `completed`, dönem 1, `restartLocked=false`; 6 robot başlangıcı 50 ms, bitişi 150 ms | PASS | [Bağımsız iz](FAZ-15-trial.json), [Vitest](FAZ-15-vitest.txt) |
| 6 robot, `coordinator_crash`, `none` | Sanal heartbeat kaybı algılanır, tüm grup iptal, otomatik yeniden başlama engelli | 70 ms çökme enjekte edildi; 90 ms gözetmen zaman aşımı ve grup iptali; 100 ms otomatik girişim `blocked_by_interlock`; 6/6 robot iptal, kilit açık değil | PASS | [Olay izi](FAZ-15-trial.json), [Electron](FAZ-15-electron.txt), [görüntü](FAZ-15-crash-six.png) |
| 6 robot, `link_loss`, `none` | Son robotun mesaj kesilmesi 20 ms sonra algılanır; grup iptal ve kilit | R06 70 ms'de `disconnected`; 90 ms `link_timeout`, grup iptali; 100 ms otomatik girişim engelli | PASS | [Olay izi](FAZ-15-trial.json), [görüntü](FAZ-15-link-loss.png), [Vitest](FAZ-15-vitest.txt) |
| 6 robot, `controller_freeze`, `none` | Son robotun heartbeat kesilmesi algılanır; grup iptal ve kilit | R06 70 ms'de `frozen`; 90 ms `controller_heartbeat_timeout`, grup iptali; 100 ms otomatik girişim engelli | PASS | [Olay izi](FAZ-15-trial.json), [görüntü](FAZ-15-freeze.png), [Vitest](FAZ-15-vitest.txt) |
| 6 robot, `data_corruption`, `none` | Değişen mesaj checksum karşılaştırmasında reddedilir; grup iptal ve kilit | Sıra 4→5 değişiminde SHA-256 eşleşmedi; 70 ms `checksum_mismatch` ve iptal; 80 ms otomatik girişim engelli; `checksumValid=false` | PASS | [Olay izi](FAZ-15-trial.json), [görüntü](FAZ-15-corrupt.png), [Vitest](FAZ-15-vitest.txt) |
| Dört arızanın her biri, `acknowledge` | Arıza giderildi varsayımı ve onaydan önce kilit açılmaz; onay yeni başlangıç üretmez | Arıza algısından +20 ms'de clear enjekte edildiğinde kilit hâlâ kapalı; +30 ms onayla açıldı; grup `cancelled`, dönem 1, ikinci başlangıç yok | PASS | [Olay izi](FAZ-15-trial.json), [Vitest](FAZ-15-vitest.txt), [Electron](FAZ-15-electron.txt) |
| Dört arızanın her biri, `restart` | Clear ve onaydan sonra ayrıca elle istek, yeni hazır bariyeri ve ikinci başlangıç | Dönem 2, iki ayrı `start`, `completed`; 6 robotta crash/link/freeze ikinci başlangıç 180 ms, bozuk veri 160 ms | PASS | [Olay izi](FAZ-15-trial.json), [Vitest](FAZ-15-vitest.txt), [görüntü](FAZ-15-manual-restart.png) |
| 1/3/6 robot × dört arıza × üç elle işlem ve normal | Her kombinasyonda beklenen iptal/tamamlama/kilit | 39/39 bağımsız koşu beklenen son duruma ulaştı; 6 robot arızalarının tam olay anlık görüntüleri kaydedildi | PASS | [39 koşu](FAZ-15-trial.json) |
| Olay sırası ve anlık durumlar | Algı başlangıçtan sonra; iptal hemen algı ardından; otomatik girişim iptal ardından; monoton zaman ve sıra | Her dört arızada sıra doğrulandı; algı anında `running`/kilit açık, iptal anında `cancelled`/kilit kapalı; `eventSeq` 1..N, zaman azalmıyor | PASS | [Vitest](FAZ-15-vitest.txt), [olay izi](FAZ-15-trial.json) |
| Aynı arıza isteği iki kez | Deterministik yanıt | Dört arızada derin eşit yanıt | PASS | [Vitest](FAZ-15-vitest.txt), [Electron](FAZ-15-electron.txt) |
| Şema 2, 0/7/kesirli robot, `move`, ek `host`/`write`, normal senaryoda restart, yabancı IPC çerçevesi ve fazladan argüman | İzin listesi dışı istekler reddedilir | Tümü reddedildi; gerçek IP/port veya hareket yolu açılmadı | PASS | [Vitest](FAZ-15-vitest.txt), [Electron](FAZ-15-electron.txt) |
| Electron Dayanıklılık sekmesi, altı robot ve dört arıza; onay/yeniden başlatma; sekme geçişi | Durum/olay tablosu ve kilit doğru; seçim korunur; tek panel görünür | 13 sekme, dört iptal, otomatik girişim olayı, 6 robot kutusu, onay ve ikinci başlangıç görüldü; sekme dönüşünde seçim korundu; sayfa hatası 0 | PASS | [Electron](FAZ-15-electron.txt), [çökme görüntüsü](FAZ-15-crash-six.png), [elle yeniden başlama](FAZ-15-manual-restart.png) |
| Temiz CMake yapılandırma/derleme/CTest | Önceki C++ sözleşmeleri korunur | 9/9 derleme, 4/4 CTest | PASS | [Yapılandırma](FAZ-15-core-config.txt), [derleme](FAZ-15-core-build.txt), [CTest](FAZ-15-ctest.txt) |
| TypeScript/Vite, Vitest, planlama, kinematik, fizik ve tam masaüstü regresyonu | Önceki faz davranışları korunur | Derleme geçti; 18 dosya/82 Vitest, 17/17 planlama, 12/12 kinematik, 8/8 fizik ve Electron regresyonu geçti; büyük JS paket uyarısı | PASS, paket uyarılı | [Derleme](FAZ-15-build.txt), [Vitest](FAZ-15-vitest.txt), [planlama](FAZ-15-planning-regression.txt), [kinematik](FAZ-15-kinematics-regression.txt), [fizik](FAZ-15-physics-regression.txt), [Electron](FAZ-15-electron.txt) |
| Gerçek koordinatörün çökmesi, Ethernet/PROFINET kopması, KRC2/KRC4 donması ve fiziksel grup durması | Gerçek saha donanımı, belgeli heartbeat, bağımsız durdurma ve emniyet testi | Yalnız olay enjeksiyonu yapıldı; gerçek süreç/ağ/robot deneyi ve kalıcı operasyonel kilit yok | BLOCKED, saha kapsamı | [Sözleşme](../docs/FAZ-15-DAYANIKLILIK.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki gözlemler teyit edilir | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

Bu fazın otomatik testleri sanal olay modeli için geçerlidir. Koordinatör gerçekte çöktüğünde aynı süreçteki yazılımın robotları durdurabileceği varsayılamaz. Gerçek grup durdurma ve yeniden başlatma koruması, kontrolör arayüzleri ve bağımsız emniyet mimarisi belli olmadan kabul edilemez.

## Kullanıcı masaüstü deneyi

1. Açık eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 15 · EN FAZLA 6 ROBOT`; on üçüncü **Dayanıklılık** sekmesini açın.
2. **6 robot → Sanal koordinatör çökmesi → Elle işlem yok → Arıza deneyini çalıştır**: `Grup iptal edildi`, `Kilit: Kapalı`, başlangıç 50 ms, algı/iptal 90 ms görünmeli. Olay tablosunda otomatik yeniden başlama girişimi için `Kilit engelledi` bulunmalı.
3. **Son robot bağlantı kopması**, **Son robot donması**, **Son robot veri bozulması** seçeneklerini ayrı çalıştırın. İlk ikisinde iptal 90 ms, bozuk veride 70 ms olmalı; hepsinde kilit kapalı kalmalı.
4. **Arıza giderildi + operatör onayı** seçin: grup iptal durumunda ve ikinci başlangıç `—` kalmalı; kilit açılmalı. **Onaydan sonra açıkça yeniden başlat** seçin: grup tamamlanmalı, ikinci başlangıç görünmeli ve olay tablosunda ikinci `Grup başladı` satırı olmalı.
5. Robotlar sekmesine geçip Dayanıklılık'a dönün; seçilen değerler ve olay kaydı görünür kalmalı.

Beklenmeyen sonucu paylaşırsanız modeli ve raporu yeniden incelerim. Bu ekran gerçek robotları durdurmaz veya başlatmaz. Depodaki faz akışına göre Faz 16'ya geçmeden önce kullanıcı deneyinin sonucunu bekliyoruz.
