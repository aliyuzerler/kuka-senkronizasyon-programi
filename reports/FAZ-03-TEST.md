# Faz 03 ayrıntılı test raporu

14 Aralık 2026 | Windows | Node 24.24.0 | Electron 39.8.10 | CMake 4.4.4 | GNU C++ 16.2.0 | Test verisi ayrı geçici dizinde

**Kabul durumu** — Sanal pendant ve en fazla altı robot için yerel ağ altyapısı testleri PASS. Kullanıcı deneyi bekleniyor. Gerçek PROFINET IO, KUKA'ya özgü TCP protokolü ve gerçek pendant görüntüsü kurulu kontrolör verileri bulunmadığı için doğrulanmadı.

Başlangıç kitinin Faz 03 test promptu 6/12/24 panel ister. Kullanıcının daha sonraki açık talebi en fazla 6 robottur. Güncel test 1/3/6 paneli doğrular ve 7 robotu reddeder. 12 ve 24 güncel ürün kapsamından çıkarıldı.

| Test girdisi | Beklenen | Gözlenen | Durum | Kanıt |
|---|---|---|---|---|
| Temiz dizinde CMake yapılandırma ve C++ derleme | Çekirdek ve test ikilileri oluşur | Çıkış kodu 0, ikililer oluştu | PASS | [Yapılandırma](FAZ-03-clean-config.txt), [derleme](FAZ-03-clean-build.txt) |
| CTest sağlık, reddetme, sanal adaptör | Üç test geçer | 3/3 geçti | PASS | [CTest](FAZ-03-clean-ctest.txt) |
| Protokole 1, 3 ve 6 robot örnekleri | Robot sayısı kadar benzersiz kayıt | Her örnek iki kez aynı JSON çıktısını verdi | PASS | [Protokol](FAZ-03-clean-protocol.txt) |
| Protokole 7 ve 25 robot | `unsupported_request`, kod 3 | Her ikisi de reddedildi | PASS | [Protokol test kaynağı](../core/tests/protocol.test.cjs), [sonuç](FAZ-03-clean-protocol.txt) |
| Bozuk JSON, sürüm 2, hareket komutu, bilinmeyen arıza, fazla alan ve büyük girdi | İstekler reddedilir | Tümü `unsupported_request` | PASS | [Protokol](FAZ-03-clean-protocol.txt) |
| Son robotun kopup sanal saatte yeniden bağlanması | Kopunca `disconnected`, son adımda `idle` ve `good` | İki durum da görüldü | PASS | [C++ testleri](FAZ-03-clean-ctest.txt), [Electron entegrasyonu](FAZ-03-electron.txt) |
| `pnpm install --frozen-lockfile`, TypeScript ve Vite | Kilitli bağımlılıklar ve arayüz derlenir | Kurulum ve derleme geçti | PASS | [Bağımlılıklar](FAZ-03-deps.txt), [masaüstü derleme](FAZ-03-desktop-build.txt) |
| Vitest IPC, SQLite geçişi, ekran kaynakları ve TCP yoklaması | Yetkisiz istek reddi, sürüm 1→2, gerçek ekran boş, yerel port erişimi | 4 dosyada 12 test geçti | PASS | [Birim testleri](FAZ-03-unit.txt) |
| Electron açılışında 1/3/6 panel | Seçilen sayı kadar sanal panel, en fazla 6 seçenek | 1/3/6 panel ve seçenekler 1–6 | PASS | [Electron entegrasyonu](FAZ-03-electron.txt) |
| Panel kaynağı ve büyütme | `simulation` etiketi, büyüyen panel ve kapatma | Altı panel sanal etiketli, dialog açılıp kapandı | PASS | [Electron entegrasyonu](FAZ-03-electron.txt) |
| Panel kapatıp robot sayısını 1'e düşürme | Eski R06 paneli ve dialog kalmaz | DOM'da R06 ve dialog kalmadı | PASS | [Electron entegrasyonu](FAZ-03-electron.txt) |
| Ayrı fiziksel switch portu `1/6` ve TCP test portu | İki alan ayrı saklanır, `verified=false` | SQLite'dan ayrı değerler geri okundu | PASS | [Electron entegrasyonu](FAZ-03-electron.txt) |
| Eski metadata dosyası ve geçersiz kayıtlar | Sürüm 2'ye geçiş, R07, hatalı IPv4/port ve `verified=true` reddi | Geçiş ile reddetmeler geçti | PASS | [Birim testleri](FAZ-03-unit.txt) |
| Kayıtlı TCP test portunu yokla | Bağlantı erişilebilir, uygulama verisi gönderilmez | Yerel sahte sunucuya bağlandı, 0 uygulama baytı gördü | PASS | [Electron entegrasyonu](FAZ-03-electron.txt), [TCP test kaynağı](../apps/desktop/desktop-integration.cjs) |
| Çevrimdışı yükleme ve uygulama sürecini yeniden açma | C++ ve SQLite hazır, envanter korunur | Hazır yanıtı ve aynı kayıt geri geldi | PASS | [Electron entegrasyonu](FAZ-03-electron.txt) |
| Eski HTML prototipi 1/3/6 regresyonu | Üst sınır 6, önceki şematik deneyler çalışır | Üç boyut ve envanter geçti | PASS | [Regresyon](FAZ-03-phase00-regression.txt) |
| Gerçek kontrolörde PROFINET IO çevrimi | Kurulu KSS/opsiyon, rol ve GSDML ile doğrulama | Kontrolör ve yapılandırma verileri verilmedi | BLOCKED | [Ağ tasarımı](../docs/AG-BAGLANTISI.md) |
| Gerçek KUKA TCP mesajı ve ekran görüntüsü | Sürümle uyumlu servis ve salt okunur çerçeve | Servis/port/mesaj ve ekran erişim belgesi verilmedi | BLOCKED | [Ekran sözleşmesi](../docs/FAZ-03-SOZLESME.md) |

İlk TCP birim testi, geçersiz zaman aşımı için eşzamansız ret bekledi. Fonksiyon bu girdiyi çağrı sırasında reddediyor. Test beklentisi buna göre düzeltildi ve tam test paketi yeniden çalıştırılıp geçti. Gerçek ağa hiç bağlanılmadı. Ağ entegrasyon testindeki `127.0.0.1` adresi ile rastgele seçilmiş port yalnızca geçici yerel test sunucusuna aitti. Test sonunda uygulama, sunucu ve geçici veri dizini kapatıldı.

Faz 03 görselleri sonraki faz regresyonlarında yeni arayüz başlığıyla üzerine yazıldı. Yanlış faz başlığı taşıyan görseller bu raporun kanıtlarından çıkarıldı. Faz 03 Electron test kaydı korundu; sonraki görseller Faz 05 regresyonu olarak yeniden adlandırıldı.

## Kullanıcı deneyi

1. `BASLAT-STUDIO.cmd` ile uygulamayı açın. Üstte `FAZ 03 · EN FAZLA 6 ROBOT` yazmalı.
2. Altı robotu gösterin. Her kartta `SANAL PENDANT` etiketi bulunmalı. R06 kartını büyütüp kapatın.
3. `Son robot yeniden bağlanır` deneyini çalıştırın. `Arıza uygulandı` adımında R06 bağlantısız, `Yeniden bağlandı` adımında R06 boşta olmalı.
4. R06 panelini büyütün. Switch portu, IPv4 adresi, TCP servis portu ve PROFINET rolünün ayrı alanlar olduğunu inceleyin. Belgeli değerleriniz varsa envantere kaydedin. Kaydetme gerçek bağlantı başlatmaz.
5. Kayıtlı TCP portunu yoklama düğmesi yalnızca port erişimini sınar. Sonuç KUKA servisini veya PROFINET çevrimini doğrulamaz.

Kullanıcının bu deneydeki gözlemi henüz alınmadı. Gerçek protokol testleri için kurulu kontrolör ve servis bilgileri gereklidir.
