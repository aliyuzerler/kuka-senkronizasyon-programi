# Faz 17 bağımsız test raporu — gerçek kontrolör fizibilitesi

17 Aralık 2026. **Karar:** Yazılımın salt okunur fizibilite sözleşmesi **PASS**; gerçek kontrolör uyumluluğu, ayrı saha ağı ve gerçek veri okuma **BLOCKED**. Faz 17 saha kabulü kapatılmadı. Kullanıcının masaüstü deneyi **PENDING**.

Testte önce kaynak kodu ve Faz 17 gereksinimi incelendi; geliştirme raporu tek başına kanıt sayılmadı. [Üretici kaynakları ve sözleşme](../docs/FAZ-17-GERCEK-KONTROLOR.md), [değerlendirme kodu](../apps/desktop/feasibility.cjs), [IPC sınırı](../apps/desktop/ipc.cjs) ayrıca denetlendi. Kaynak kodunda fizibilite modülünün ağ açma veya robot komutu yöntemi bulunmuyor. Electron testinde gerçek bir yerel TCP dinleyicisine **sıfır bağlantı** ölçüldü.

| Test girdisi | Beklenen | Gözlenen | Karar | Kanıt |
|---|---|---|---|---|
| R01, yalnız kayıtlı IPv4/TCP portu, diğer alanlar boş | TCP yoklaması kullanılabilir; uygulama telemetrisi/PROFINET IO/yazma/hareket kapalı | `tcpPortProbe=true`, diğer dört yetenek `false`, `adapter_blocked`; gerekli kanıtlar listelendi | PASS | [Vitest](FAZ-17-vitest.txt), [kod](../apps/desktop/feasibility.cjs) |
| R06, örnek KR C4/KSS 8.6/-/S 5.0 ve tüm form alanları dolu | Genel üretici belge örneği görünsün; saha doğrulaması ve adaptör açılmasın | `publishedExamples` var, `missing=[]`; `adapter_blocked`, gerçek yetenekler `false` | PASS | [Vitest](FAZ-17-vitest.txt), [KUKA ürün kaydı](https://my.kuka.com/s/product/kukaprofinet-s-50/01t58000005qXnzAAE?language=en_US) |
| KR C2/KSS 5.4 ve 5.6, PROFINET 2.3 örnekleri; KR C4/KSS 8.6 ama opsiyon belirsiz | Belge örneği ancak tam yayımlanmış kombinasyonda gösterilsin; diğerleri için desteksizlik iddiası üretilmesin | KR C2/5.4 ve KR C4/8.6 opsiyon belirsizken eşleşme yok; KR C2/5.6/PROFINET 2.3 için kılavuz örneği; hiçbirinde adaptör açılmadı | PASS | [Vitest](FAZ-17-vitest.txt), [KUKA ürün kaydı](https://my.kuka.com/s/product/krc-upgrade-profinet-23/01t58000003cPjeAAE?language=en_US) |
| R07, `command:move`, `robotWrite:true`, fazla argüman ve yabancı frame | IPC kesin ret | Tamamı `IPC request rejected` / geçersiz şema ile reddedildi | PASS | [Vitest](FAZ-17-vitest.txt), [Electron](FAZ-17-electron.txt) |
| Altı yuva ve sahte yerel TCP sunucusu açıkken fizibilite ekranı | Tek görünür sekme; değerlendirmede TCP bağlantısı ve renderer hatası yok | Altı kart, tek panel, `connections=0`, `pageErrors=[]`; ekran `Gerçek adaptör bloke` gösterdi | PASS | [Electron](FAZ-17-electron.txt), [ekran](FAZ-17-feasibility.png) |
| PROFINET RT ile TCP portu ayrımı | TCP yoklaması PROFINET IO olarak sunulmasın | Kodda `profinetIo=false`; belgede ayrı kanallar açıklanıyor | PASS, tasarım incelemesi | [PI kaynağı](https://us.profinet.com/profinet-communication-channels/), [ağ belgesi](../docs/AG-BAGLANTISI.md) |
| Temiz C++ yapılandırma, derleme ve CTest | Önceki çekirdek sözleşmeleri geçsin | 9/9 Ninja adımı, 4/4 CTest geçti | PASS | [Yapılandırma](FAZ-17-core-config.txt), [derleme](FAZ-17-core-build.txt), [CTest](FAZ-17-ctest.txt) |
| TypeScript/Vite ve tüm Vitest; planlama/kinematik/fizik regresyonları | Derleme ve bağımsız önceki faz testleri geçsin | Derleme geçti; 97/97 Vitest; Python 17/17, 12/12, 11/11 geçti | PASS; paket boyutu uyarısı | [Derleme](FAZ-17-build.txt), [Vitest](FAZ-17-vitest.txt), [Python kayıtları](FAZ-17-planning-pixi.txt) |
| Sistem Python ve `.pixi` yorumlayıcısı aktivasyonsuz | Ortam hatası teşhis edilip doğru ortamda testler tekrarlansın | Sistem Python import hatası; `.pixi` aktivasyonsuz DLL hatası; PATH düzeltmesiyle tüm testler geçti | PASS, test ortamı düzeltildi | [İlk import hatası](FAZ-17-planning.txt), [DLL çıkış kodu](FAZ-17-python-dll.txt), [başarılı tekrar](FAZ-17-planning-pixi.txt), [başarılı kinematik](FAZ-17-kinematics-pixi.txt), [başarılı fizik](FAZ-17-physics-pixi.txt) |
| R01–R06 gerçek kontrolör sürümleri, opsiyon/lisans, protokol belgesi ve mühendis incelemesi | Her robot için belge ve yetki doğrulansın | Başlangıç ZIP envanterinde yol haritası/faz istemleri ve boş şablon var; kontrolör başına belgeler veya inceleme kaydı yok. Genel ürün sayfaları kurulu donanım kanıtı değil | BLOCKED | [Kanıt listesi](../docs/FAZ-17-GERCEK-KONTROLOR.md) |
| Ayrı NIC/VLAN, gerçek TCP uygulama verisi, PROFINET IO ve altı robot saha senkronu | Saha ağı/cihazlar ve bağımsız ölçüm | Saha erişimi, servis şeması ve donanım yok; yalnız yerel TCP port yoklaması mevcut | BLOCKED | [Ağ sınırı](../docs/AG-BAGLANTISI.md), [teknik belge](../docs/FAZ-17-GERCEK-KONTROLOR.md) |
| Kullanıcının Faz 17 masaüstü deneyi | Saha fizibilitesi sekmesindeki altı yuva, eksik kanıtlar ve kapalı yetenekler görülür | Otomatik Electron testi geçti; kullanıcı gözlemi henüz alınmadı | PENDING | [Deney adımları](#kullanıcı-deneyi) |

Eski tam Electron regresyon betiğinin 15 sekme/yeni API beklentisi güncellendi; betik geçmiş fazların ekran ve benchmark kanıtlarını yeniden yazdığı için bu turda baştan çalıştırılmadı. Faz 17'e özel Electron testi yeni akışı doğruladı. Böylece eski fazların tüm görsel akışlarının yeniden sınandığı iddia edilmiyor.

## Kullanıcı deneyi

1. [BASLAT-STUDIO.cmd](../BASLAT-STUDIO.cmd) ile uygulamayı açın. Üstte `FAZ 17 · EN FAZLA 6 ROBOT` yazısını ve **Saha fizibilitesi** sekmesini bulun.
2. R01–R06 kartlarını kontrol edin. Daha önce kaydettiğiniz IP/port varsa yalnız **kayıtlı, doğrulanmamış** olarak görünmeli.
3. Yalnız ekran davranışını denemek için R01, `KR C4`, `8.6`, `KUKA.PROFINET -/S` ve `5.0` girip **Eksikleri değerlendir** düğmesine basın. KUKA ürün belgesi örneği listelense de `Gerçek adaptör bloke`, `Uygulama telemetrisi: kapalı`, `PROFINET IO: kapalı` görünmeli. Örnek değerler gerçek robot verisi değildir.
4. İsterseniz gerçek kontrolörünüzün KSS/opsiyon bilgilerini girerek eksik listesini görün. Belge veya inceleme kimliği yazmak bağlantı başlatmaz. Gözlemlediğiniz ekranı veya hatayı paylaşın.

Gerçek bağlanma deneyi, kontrolör ve servis belgeleri ile yetkili saha mühendisinin ağ incelemesi gelene kadar planlanamaz. Faz 17 saha kabulü bu nedenle açık kalır.
