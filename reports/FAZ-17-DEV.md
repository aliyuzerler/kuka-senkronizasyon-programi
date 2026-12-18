# Faz 17 geliştirme raporu — gerçek kontrolör fizibilitesi

17 Aralık 2026. **Durum:** Yazılım fizibilite modülü hazır; gerçek kontrolör adaptörü ve saha kabulü bloke. Kullanıcının üst sınırı R01–R06 olarak korundu.

## Plan ve uygulama

1. Önce Faz 16 kabul raporu, Faz 17 istemleri, ağ sözleşmesi ve mevcut IPC/ağ kodu incelendi. Önceki fazın gerçek robot testi zaten BLOCKED, kullanıcı masaüstü deneyi PENDING idi.
2. KUKA ve PI kaynakları karşılaştırıldı. [Teknik fizibilite belgesi](../docs/FAZ-17-GERCEK-KONTROLOR.md) kaynakların doğruladığı sürüm örneklerini, PROFINET/TCP ayrımını ve saha kanıtlarını listeler. KR C2/4 ailesinden kurulu opsiyon veya uygulama protokolü çıkarılmadı.
3. `studio:feasibility:assess:v1` eklendi. Ana süreç yalnız kayıtlı ağ envanterini okur; tam sekiz alanlı IPC isteği R01–R06 ile sınırlıdır. Sonuç her durumda `adapter_blocked`. `tcpPortProbe` kayıtlı IP/portla yoklamanın kullanılabilirliği; telemetri, PROFINET IO, yazma ve hareket `false`.
4. On beşinci **Saha fizibilitesi** sekmesinde altı robot yuvası, boş kanıt alanları, eksikler, yayımlanmış belge örnekleri ve kapalı yetenekler gösterilir. Metin alanları diske kaydedilmez. Bilgi girmek kontrolöre bağlanmaz.
5. Mevcut ağ belgesi ve eski tam Electron testindeki sekme/API sayımı güncellendi. Faz 17 için ayrı Electron testi eklendi; sahte TCP sunucusunda değerlendirme sırasında sıfır bağlantı gözlendi.

## Değişen dosyalar

- `apps/desktop/feasibility.cjs`: değerlendirme ve şema doğrulaması.
- `apps/desktop/ipc.cjs`, `main.cjs`, `preload.cjs`: sürümlü, salt okunur IPC yolu.
- `apps/desktop/src/FeasibilityPanel.tsx`, `main.tsx`, `style.css`: tek sekmedeki saha ekranı.
- `apps/desktop/src/feasibility.test.ts`, `phase17-integration.cjs`: birim/IPC ve masaüstü testi.
- `apps/desktop/desktop-integration.cjs`: 15 sekme ve yeni API beklentisi.
- `docs/FAZ-17-GERCEK-KONTROLOR.md`, `docs/AG-BAGLANTISI.md`: kaynak, sözleşme, eksik saha verileri.
- `README.md`: Faz 17 durum özeti ve rapor bağlantıları.

## Çalıştırılan komutlar ve sonuçlar

| Komut | Sonuç | Kanıt |
|---|---|---|
| `pnpm build` | PASS; TypeScript/Vite derlendi. 500 kB üstü paket uyarısı devam ediyor. | [Derleme](FAZ-17-build.txt) |
| `pnpm test` | PASS, 20 dosya / 97 test | [Vitest](FAZ-17-vitest.txt) |
| `node phase17-integration.cjs` | PASS, altı yuva, sıfır TCP bağlantısı, IPC reddi, sıfır renderer hatası | [Electron](FAZ-17-electron.txt), [ekran](FAZ-17-feasibility.png) |
| `cmake -S core -B core/build-phase17-clean -G Ninja`, `cmake --build core/build-phase17-clean`, `ctest --test-dir core/build-phase17-clean --output-on-failure` | PASS, 9/9 derleme ve 4/4 CTest | [Yapılandırma](FAZ-17-core-config.txt), [derleme](FAZ-17-core-build.txt), [CTest](FAZ-17-ctest.txt) |
| `.pixi/envs/default/python.exe -m unittest discover ...` (`Library/bin` PATH başında) | PASS, planlama 17/17, kinematik 12/12, fizik 11/11 | [Planlama](FAZ-17-planning-pixi.txt), [kinematik](FAZ-17-kinematics-pixi.txt), [fizik](FAZ-17-physics-pixi.txt) |

İlk Python denemesi sistem Python'unda NumPy/MuJoCo bulunmadığı için import aşamasında başarısız oldu ([planlama](FAZ-17-planning.txt), [kinematik](FAZ-17-kinematics.txt), [fizik](FAZ-17-physics.txt)). `.pixi` Python'ını `Library/bin` PATH olmadan başlatınca Pinocchio bağımlılığı DLL yüklemesinde `-1066598273` çıkış koduyla durdu ([kayıt](FAZ-17-python-dll.txt)). PATH düzeltilip testler tekrar çalıştırıldı; ürün kodunda değişiklik gerekmedi.

## Varsayımlar ve açık sorunlar

- R01–R06 için gerçek model/seri, KSS, opsiyon/lisans, WorkVisual/GSDML ve belgeli TCP servis şeması verilmedi. Üretici belgeleri yalnız genel ürün eşleşmeleri sunuyor. Yetkili mühendis incelemesi yapılamadı.
- PC/switch ağı için ayrı NIC/VLAN ve saha erişim denetimi doğrulanmadı. Gerçek robot ağında test veya hareket komutu yapılmadı.
- Faz 16'da görülen 60 s RSS artışı bu fazda yeniden araştırılmadı. 500 kB üstü JS paket uyarısı sürüyor.
- Faz 17 yazılım testi, gerçek altı robot senkronunu veya uygulama katmanı haberleşmesini kanıtlamaz. Gerçek adaptör için kontrolör başına belge ve saha onayı bekleniyor.
