# Faz 13 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows | MuJoCo 3.6.0 | Electron 39.8.10

**Karar:** Sabit örnek kavrayıcılarla MuJoCo'da ideal rijit bağ, yumuşak sürtünmeli temas, iki/altı pad yük dağılımı, kütle merkezi kayması ve tüm pad'lerin bırakılması **PASS**. Hareketli gerçek robotlarla ortak parça taşıma ve saha emniyeti **BLOCKED**. Kullanıcı masaüstü deneyi **PENDING**. Bu fazın fizik modelinin sınırları [sözleşmede](../docs/FAZ-13-KAVRAMA.md).

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| 2/6 `rigid`, 1 kg parça, 300×5 ms | MuJoCo weld eşitliği; temas yok; parça başlangıç Z≈0,55 m'de kalır | 12/36 eşitlik satırı, 0 temas; son Z 0.549946/0.549982 m; dikey çözücü çarpanları toplamı 9,81 | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json) |
| 2/6 `contact`, 1,5 sürtünme, 0,5 mm pad bindirmesi | Temas kuvvetleri var; yükün dikey toplamı yaklaşık 9,81 N; parça sınırlı sarkar | 2/6 için 8/24 temas; son Z 0.547777/0.549259 m; her pad Fx büyüklüğü 14,440 N, Fz 4,905/1,635 N; toplam 9,810 N | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json), [kuvvet tablosu](FAZ-13-contact-forces.png) |
| Rijit ve temas modunu karşılaştırma | Rijitte temas kuvveti 0; temas modunda weld satırı 0 ve göreli pad/parça sapması rijitten büyük | Rijit 0 temas, 12/36 weld satırı; temas 8/24 temas, 0 weld satırı; son en büyük sapmalar 2 pad için 0.054/2.223 mm, 6 için 0.018/0.741 mm | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json) |
| Kütle merkezi parça yerel X +30 mm, 2/6 pad | Sağ/sol dikey kuvvet payı değişir; toplam ağırlığa yakın, momentler son durağan örnekte dengeli | 2 pad 4.825/4.985 N; 6 pad sol 1.610, sağ 1.660 N; toplam ≈9,81 N; net temas moment normu <0,001 Nm | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json) |
| `grip_loss`: 100. adımda tüm pad temasları devre dışı | 0,5 s'de pad kuvveti sıfırlanır, parça düşer ve zeminle temas eder | 100. adımda pad teması/kuvveti 0; 1,5 s'de Z 0.049494 m, zemin teması 4; pad/parça farkı 500.506 mm | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json), [bırakma görüntüsü](FAZ-13-released-part.png) |
| `overconstraint`: iki rijit hedef arasında 5 mm çelişki, 1 mm tolerans | Fizik çözümü başlatılmadan plan ret | `incompatible_rigid_grip_targets`; eski sonuç tablosu UI'de kaldırıldı | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [Vitest](FAZ-13-vitest.txt), [Electron](FAZ-13-electron.txt) |
| Aynı 6 pad `contact` isteği iki kez | Sonuç deterministik | Tam yanıt derin eşit | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [Electron](FAZ-13-electron.txt) |
| Sürüm 2, 7 pad, `move`, fazla `host`/`write`, yabancı IPC çerçevesi, bozuk fixture SHA | İzin listesi dışı istekler ve bozuk fixture reddedilir | Tümü reddedildi; ana çerçeve dışı IPC reddi doğrulandı | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [Vitest](FAZ-13-vitest.txt), [Electron](FAZ-13-electron.txt) |
| Zaman damgaları | 0/0,1/0,25/0,5/1/1,5 s, 5 ms temel fizik adımı | Altı damga nanosaniye cinsinden tam eşleşti; `timestepNs=5_000_000` | PASS | [Fizik testleri](FAZ-13-physics-unit.txt), [iz](FAZ-13-trial.json) |
| Electron Taşıma fiziği sekmesi, 2→6 ve tüm modlar | Kuvvet/kısıt ayrı sütun, 3B kare, kaydırıcı, ret ve sekme durumları çalışır | 2→6 satır, COM sonucu, düşme, rijit çarpan `1.635`, ret, gizli canvas 0 ve dönüşte yeniden çizim | PASS | [Electron](FAZ-13-electron.txt), [6 pad](FAZ-13-contact-six.png), [tablo](FAZ-13-contact-forces.png) |
| Temiz CMake yapılandırma/derleme/CTest | Önceki C++ sözleşmeleri geçer | 9/9 derleme, 4/4 CTest | PASS | [Yapılandırma](FAZ-13-core-config.txt), [derleme](FAZ-13-core-build.txt), [CTest](FAZ-13-ctest.txt) |
| TypeScript/Vite, Vitest ve önceki Python fazları | Yeni sekme ve önceki davranışlar korunur | Üretim derlemesi; 16 dosya/65 Vitest; 8/8 fizik, 11/11 planlama, 12/12 kinematik; tam Electron regresyonu geçti | PASS, paket uyarılı | [Derleme](FAZ-13-build.txt), [Vitest](FAZ-13-vitest.txt), [fizik](FAZ-13-physics-unit.txt), [planlama](FAZ-13-planning-regression.txt), [kinematik](FAZ-13-kinematics-regression.txt), [Electron](FAZ-13-electron.txt) |
| Gerçek altı robotun taşıma yükleri, mafsal torkları ve emniyet | Saha modeli, sensör ve bağımsız ölçümle doğrulanmış sonuç | Gerçek robot/gripper/parça ve protokol verisi yok; hareket yolu uygulanmadı | BLOCKED, saha doğrulaması | [Kapsam](../docs/FAZ-13-KAVRAMA.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki görsel ve sayısal sonuçlar teyit edilir | Henüz kullanıcı gözlemi yok | PENDING | Aşağıdaki adımlar |

Fizik testleri yalnız sabit örnek parametrelerinin sonucunu doğrular. Temas kuvveti `mj_contactForce` üzerinden, tork parça kütle merkezine göre; rijit moddaki çarpanlar MuJoCo eşitlik çözümünden alınır. Gerçek KUKA yük paylaşımı veya robot torku çıkarılamaz. Başlangıç temas ayarında görülen yapay çok yüksek normal kuvvet, 0,5 mm bindirme ve daha yumuşak temas referansı ile giderildi; son modelin yaklaşık 14,44 N/pad normal kuvveti testte sınırlandı.

## Kullanıcı masaüstü deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 13 · EN FAZLA 6 ROBOT`; on birinci **Taşıma fiziği** sekmesi görünmeli.
2. **2 kavrayıcı → Esnek sürtünmeli temas → MuJoCo deneyini çalıştır**: t=1,50 s'de parça Z≈`0.5478 m`, toplam dikey temas `9.810 N`, iki pad yaklaşık `4.905 N` olmalı.
3. **6 kavrayıcı** ile tekrar çalıştırın: altı pad yaklaşık `1.635 N`, parça Z≈`0.5493 m` olmalı. Zaman sürgüsünde 0–1,5 s örneklerini ve 3B parçayı inceleyin.
4. **Kütle merkezi +30 mm**: altı pad'de sol grup yaklaşık `1.610 N`, sağ grup `1.660 N` olmalı. **0.5 s'de tüm kavrayıcılar bırakır**: son parça Z≈`0.0495 m`, dikey pad kuvveti `0 N` olmalı.
5. **İdeal rijit bağ**: temas `0`, eşitlik satırı altı pad için `36`; son sütunda yaklaşık `1.635` çözücü çarpanı görünmeli. **Uyumsuz rijit hedef · ret**: `incompatible_rigid_grip_targets` görünmeli.

Bu deney yalnız örnek parçanın sabit pad'lerle tutulması ve bırakılmasıdır; gerçek robotların ortak taşıma hareketi değildir. Beklenmeyen sonucu veya ekranı paylaşırsanız raporu ve modeli yeniden incelerim. Depodaki faz akışına göre Faz 14'e geçmeden önce kullanıcı deneyi beklenir.
