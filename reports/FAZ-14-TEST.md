# Faz 14 ayrıntılı bağımsız test raporu

16 Aralık 2026 | Windows | Referans simülasyon

**Karar:** Tanımlı örnek kapsül/küre ve doğrusal eklem geçişi için iki/altı robot çarpışma taraması **PASS**. Gerçek KRC2/KRC4 hücre geometrisi ve hareket güvenliği **BLOCKED**; veri ve bağımsız saha doğrulaması yok. Kullanıcının masaüstü deneyi **PENDING**. Buradaki `accepted` yalnız [Faz 14 sözleşmesindeki](../docs/FAZ-14-CARPISMA.md) sınırlı model içindir.

| Test girdisi | Beklenen sonuç | Gözlenen sonuç | Karar | Kanıt |
|---|---|---|---|---|
| 2 robot, `clear`, sabit Faz 11 yolu | 20 aralık taranır; örnek modelde ret yok | `accepted`; 20/20; en düşük hesaplanan alt açıklık `0.270980 m` | PASS | [Bağımsız iz](FAZ-14-trial.json), [planlama birim testleri](FAZ-14-planning-unit.txt) |
| 6 robot, `clear`, aynı referans hücre | 20 aralık taranır; alt açıklık pozitif | `accepted`; 20/20; alt açıklık `0.234159 m` | PASS | [Bağımsız iz](FAZ-14-trial.json), [6 robot görüntüsü](FAZ-14-six-clear.png) |
| 2/6 robot, `robot_robot`: R02 bazı R01 ile çakışık | Örnek bağlantı örtüşmesi ret | Her iki sayıda ilk aralıkta `rejected`, `robot_robot`, `sample_overlap`; alt açıklık `−0.050770 m` | PASS | [Bağımsız iz](FAZ-14-trial.json), [görüntü](FAZ-14-robot-robot.png) |
| 2/6 robot, `robot_part`: parça küresi R01 son TCP yakınında | Robot–parça geçişi ret | Her iki sayıda 8. aralıkta `rejected`, `robot_part`, `swept_possible`; ilk alt açıklık `−0.008250 m`; final TCP–merkez uzaklığı kapsül+parça yarıçapından küçük | PASS | [Bağımsız iz](FAZ-14-trial.json), [birim testleri](FAZ-14-planning-unit.txt), [görüntü](FAZ-14-robot-part.png) |
| 2/6 robot, `robot_cell`: engel küresi R01 son TCP yakınında | Robot–hücre geçişi ret | Her iki sayıda 9. aralıkta `rejected`, `robot_cell`, `swept_possible`; ilk alt açıklık `−0.010969 m`; final TCP–merkez uzaklığı kapsül+engel yarıçapından küçük | PASS | [Bağımsız iz](FAZ-14-trial.json), [birim testleri](FAZ-14-planning-unit.txt), [görüntü](FAZ-14-robot-cell.png) |
| İki sıfır uzunluklu proxy, uçlarda 0,2 m ayrı; yer değiştirirken ortada çakışır | Örnek uçları açık olsa bile süpürme ret verir | Uç açıklığı pozitif, orta noktada mesafe 0; hareket sınırı alt açıklığı negatif hesapladı | PASS | [Planlama birim testleri](FAZ-14-planning-unit.txt) |
| Sabit/kesişen/paralel/çökmüş doğru parçaları ve 40 tohumlu rastgele çift | Uzaklık doğru veya 41×41 örnek ızgarasının en küçük değerinden büyük değil; yanlış negatif oluşturmaz | Bütün karşılaştırmalar geçti | PASS | [Planlama birim testleri](FAZ-14-planning-unit.txt) |
| Altı yolun 0/5/10/15. aralıklarında 0,25/0,5/0,75/1 enterpolasyon oranı | Her zincir noktasının yer değiştirmesi bildirilen üst sınır içinde | Bütün örneklerde üst sınır sağlandı | PASS | [Planlama birim testleri](FAZ-14-planning-unit.txt) |
| Aynı istek iki kez; fixture SHA bozulması | Yanıt deterministik, bozuk kaynak reddedilir | Derin eşit yanıt; bozuk SHA'da `trajectory_fixture_hash_mismatch` | PASS | [Planlama birim testleri](FAZ-14-planning-unit.txt), [Electron](FAZ-14-electron.txt) |
| 7 robot, şema 2, `move`, ek `host`/`write`, yabancı IPC çerçevesi ve fazladan argüman | İzin listesi dışı istekler ve çerçeve reddedilir | Python, Node ve Electron sınırlarında ret | PASS | [Planlama](FAZ-14-planning-unit.txt), [Vitest](FAZ-14-vitest.txt), [Electron](FAZ-14-electron.txt) |
| Electron Çarpışma sekmesi, 2→6, dört deney, sekme gizle/göster | Sonuç/ret türleri ve 3B çizim görünür; gizliyken canvas temizlenir | 12 sekme, bir görünür panel; 2/6 ve üç ret türü doğrulandı; gizlide 0, dönüşte 1 canvas; sayfa hatası 0 | PASS | [Electron](FAZ-14-electron.txt), [açık yol](FAZ-14-six-clear.png), [ret görüntüsü](FAZ-14-robot-part.png) |
| Temiz CMake yapılandırma, derleme, CTest | Önceki C++ sözleşmeleri korunur | 9/9 derleme; 4/4 CTest | PASS | [Yapılandırma](FAZ-14-core-config.txt), [derleme](FAZ-14-core-build.txt), [CTest](FAZ-14-ctest.txt) |
| TypeScript/Vite, Vitest, önceki Python fazları ve tam Electron regresyonu | Yeni sekme önceki işlevleri bozmaz | Derleme geçti; 17 dosya/68 Vitest, 17/17 planlama, 12/12 kinematik, 8/8 fizik, masaüstü regresyonları geçti; Vite büyük paket uyarısı | PASS, paket uyarılı | [Derleme](FAZ-14-build.txt), [Vitest](FAZ-14-vitest.txt), [planlama](FAZ-14-planning-unit.txt), [kinematik](FAZ-14-kinematics-regression.txt), [fizik](FAZ-14-physics-regression.txt), [Electron](FAZ-14-electron.txt) |
| Gerçek altı KRC2/KRC4 robotun gövde/takım/parça/hücre çarpışmasızlığı | Saha mesh, ölçüm, belgeli hareket yolu ve bağımsız emniyet doğrulaması | Veriler ve gerçek kontrolör bağlantısı yok; gerçek hareket testi yapılmadı | BLOCKED, saha kapsamı | [Teknik sınırlar](../docs/FAZ-14-CARPISMA.md) |
| Kullanıcının masaüstü deneyi | Aşağıdaki kabul/ret örnekleri gözlemlenir | Kullanıcı gözlemi henüz yok | PENDING | Aşağıdaki adımlar |

`swept_possible` gerçek çarpışma gözlemi değil, matematiksel alt sınırın güvenli kabul vermemesidir. `minimumClearanceLowerBoundM` ret durumunda ilk ret anına dek kontrol edilen çiftlerin en küçüğüdür; tüm yolun kesin minimumu değildir. Kapsül yarıçapları gerçek robotun güvenli dış hacmi olarak doğrulanmadı. Bu sebeple gerçek hareket veya saha emniyeti için bu taramanın kabul kararı kullanılmaz.

## Kullanıcı masaüstü deneyi

1. Eski Studio penceresini kapatıp [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile açın. Üstte `FAZ 14 · EN FAZLA 6 ROBOT`; üst gezinmedeki on ikinci **Çarpışma** sekmesi görünmeli.
2. **2 robot → Açık örnek yol → Süpürülen hacmi tara**: `Örnek modelde kabul`, `20/20`, yaklaşık `0.271 m` görünmeli. **6 robot** ile tekrar: `20/20`, yaklaşık `0.234 m` ve altı renkli referans zinciri görünmeli.
3. **R02 bazını R01 ile çakıştır**: `Plan reddedildi`, `Robot–robot`, `Örnekte örtüşme` görünmeli.
4. **Parçayı R01 yoluna koy** ve **Hücre engelini R01 yoluna koy**: sırasıyla `Robot–parça` ve `Robot–hücre`, `Süpürmede olası örtüşme` görünmeli.
5. Robotlar sekmesine geçip Çarpışma'ya dönün. Altı robot seçimi korunmalı, 3B önizleme yeniden görünmeli.

Beklenmeyen sayı, mesaj veya görüntüyü paylaşırsanız yeniden inceleyebilirim. Bu deney yalnız referans simülasyonudur; IP girerek altı gerçek robota bağlanmayı veya sahada güvenli hareketi göstermez. Depodaki faz akışına göre Faz 15'e geçmeden önce bu denemenin sonucunu bekliyoruz.
