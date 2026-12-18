# Faz 03 geliştirme raporu

14 Aralık 2026. Kullanıcı, KRC2/KRC4 sistemini Ethernet switch üzerinden bilgisayara bağlayacağını, PROFINET ve TCP/IP kullanacağını, robot sayısını en fazla altı ile sınırlayacağını belirtti. Kontrolör başına KSS sürümü, PROFINET opsiyonu/rolü ve TCP servis belgesi verilmedi. Bunlar varsayılmadı.

## Faz 02 kabul incelemesi

Sanal `IRobotAdapter`, `VirtualClock`, durum makinesi, bağlantı kaybı, eski veri ve desteklenmeyen komut testleri Faz 02 sonunda geçti. Kullanıcı bu şartlar sağlanırsa Faz 03'e geçilmesini istedi. Sonradan belirtilen altı robot üst sınırı C++ `makeSimFleet`, JSON protokolü, Electron IPC, masaüstü seçimi ve eski HTML prototipinde uygulandı. Güncel testler 1, 3 ve 6 robotu kabul ediyor, 7 robotu reddediyor. Eski 12 ve 24 robot sonuçları tarihsel raporlarda tutuldu.

## Yapılan çalışma

- `apps/desktop/src/main.tsx` altı sanal pendant paneli, büyütülmüş görünüm, bağlantı/veri kalitesi ve yeniden bağlanma adımı gösterir. Gerçek KUKA ekranı etiketi kullanılmaz.
- `apps/desktop/src/screens.ts` sanal ekran modelini ve `IReadOnlyScreenAdapter` sözleşmesini tanımlar. Kurulmamış gerçek ekran adaptörü görüntü üretmez ve yazma yöntemi yoktur.
- `core/scenario.cpp` son robot için bağlantı kaybı ile yeniden bağlanma kayıtları üretir. Bunlar sanal saatle hesaplanır.
- `apps/desktop/metadata.cjs` sürüm 1 SQLite dosyasını sürüm 2'ye yükseltir ve R01–R06 ağ envanterini saklar. Alanlar fiziksel switch portu, IPv4, TCP servis portu/adı, PROFINET rolü/cihaz adı ve `verified=false` değeridir.
- `apps/desktop/transports.cjs` kayıtlı adrese yalnızca TCP el sıkışması yapan, uygulama baytı göndermeyen bir erişim yoklaması sağlar. Uygulama bu işlemi yalnızca kullanıcı düğmeye bastığında yapar.
- `adapters/readonly/transport.hpp` PROFINET IO ve TCP/IP türlerini ayıran salt okunur transport sözleşmesidir. PROFINET yığını uygulanmadı.

Sözleşmeler [Faz 03 sözleşmesinde](../docs/FAZ-03-SOZLESME.md) ve [ağ tasarımında](../docs/AG-BAGLANTISI.md) açıklanır. PROFINET RT trafik türünün TCP portundan ayrı tutulması [PROFINET International](https://www.profinet.com/community/faq) ve [PI North America](https://us.profinet.com/profinet-communication-channels/) belgelerine dayanır. KRC2/KRC4 kurulumlarında belirli opsiyonların bulunduğu iddia edilmez.

## Uygulama seçimleri

Kullanıcı IPv4/TCP servisini tarif ettiği için envanter IPv4 adresini doğrular. PROFINET rolü varsayılan `unknown` kalır. Switch port etiketi 32 karaktere kadar metindir. TCP servis portu 1–65535 aralığındadır. TCP yoklaması için 1 saniyelik zaman aşımı seçildi. Bu sınırlar ürün uygulaması ve test seçimleridir, KUKA üretici sınırı değildir. Bir alanın kaydedilmesi `verified` değerini değiştirmez.

## Komutlar ve sonuçlar

`cmake -S core -B core/build-phase03-clean -G Ninja`, `cmake --build core/build-phase03-clean`, `ctest --test-dir core/build-phase03-clean --output-on-failure` ve temiz ikiliye karşı `node core/tests/protocol.test.cjs` geçti. `apps/desktop` dizininde `pnpm install --frozen-lockfile`, `pnpm run build`, `pnpm run test` ve Playwright Electron entegrasyonu geçti. Eski HTML prototipinin 1/3/6 regresyonları da geçti. Test ayrıntıları [Faz 03 test raporunda](FAZ-03-TEST.md) bulunur.

## Değişen dosyalar

`core/main.cpp`, `core/CMakeLists.txt` önceki aşamadaki yapılandırma, `core/scenario.cpp`, `core/sim/virtual_controller.hpp`, `core/sim/virtual_controller.cpp`, `core/tests/sim_tests.cpp`, `core/tests/protocol.test.cjs`, `adapters/readonly/transport.hpp`, `apps/desktop/main.cjs`, `apps/desktop/preload.cjs`, `apps/desktop/ipc.cjs`, `apps/desktop/metadata.cjs`, `apps/desktop/network-config.cjs`, `apps/desktop/transports.cjs`, `apps/desktop/src/main.tsx`, `apps/desktop/src/style.css`, `apps/desktop/src/screens.ts`, ilgili test dosyaları, `Studio.html`, `test.cjs`, `inventory-test.cjs`, `scenarios/phase03-*.json`, `README.md`, `docs/FAZ-02-SOZLESME.md`, `docs/FAZ-03-SOZLESME.md`, `docs/AG-BAGLANTISI.md`, `docs/TEST-STRATEJISI.md` ve `reports/FAZ-03-*`.

## Açık sorunlar

Gerçek PROFINET IO kurulumu, KUKA'ya özgü TCP veri akışı ve gerçek pendant ekranı için doğrulanmış sürüm/opsiyon/protokol bilgisi yoktur. TCP portuna erişmek bu özelliklerin çalıştığını göstermez. Masaüstü panelleri sanal durum kayıtlarıdır. Robot hareketi, eklem geometrisi, fizik ve gerçek senkronizasyon henüz yoktur.
