# Faz 04 uygulama planı

15 Aralık 2026. Girdi [Faz 04 geliştirme](../prompts/FAZ-04-GELISTIRME.md) ve [bağımsız test](../prompts/FAZ-04-TEST.md) tanımlarıdır. Faz 03 yerel kabul testleri geçti, kullanıcı deneyi henüz kayıtlı değildir. Kullanıcının devam talebiyle Faz 04 çalışması başlatıldı.

1. SRC/DAT adlarını ve referanslarını doğrulayan açıkça sınırlı çözümleyici, AST ve sembolik sanal iz oluştur.
2. Monaco editörü, çift dosya, fark görünümü, dosya kodlaması seçimi ve sürüm geri alma arayüzünü ekle.
3. SQLite metadata şemasını sürüm 3'e taşı. Geçerli belgeleri değişmez sürümler olarak sakla ve beklenen sürüm çatışmasını reddet.
4. Sürüm 1 KRL IPC çağrılarını ana çerçeveye sınırla. Gerçek kontrolör hareketi veya dosya aktarımı ekleme.
5. Geçerli/geçersiz örnekleri, kodlamayı, sürüm geçmişini, temiz C++ derlemeyi, Electron arayüzünü ve Faz 00–03 regresyonlarını test et. Ölçülen sonuçları ayrı rapora kaydet.

Kabul sınırı KRL alt kümesinin yazılım davranışıdır. KRC2/KRC4 ve KSS derlenebilirliği, robot hareketi, fiziksel yörünge ve gerçek ağ bağlantısı bu fazda doğrulanmış sayılmaz.
