# Faz 05 uygulama planı

15 Aralık 2026. Girdi [Faz 05 geliştirme](../prompts/FAZ-05-GELISTIRME.md) ve [test](../prompts/FAZ-05-TEST.md) tanımlarıdır. Faz 04 yazılım testleri geçti; kullanıcının ayrı deneme sonucu kaydedilmedi. Kullanıcının devam talebi üzerine Faz 05 başlatıldı.

1. Yerel ZIP arşivini dosya seçme penceresinden alıp salt okunur ve boyut sınırlarıyla tara. Dosyaları diske çıkarma.
2. Arşivin ve içerdiği dosyaların SHA-256 özetlerini hesapla; isteğe bağlı beklenen hash'i karşılaştır. DAT dosyalarındaki atamaları ham ve semantik olarak bilinmeyen alanlar şeklinde katalogla.
3. Çevrimdışı imaj dosyasının yalnızca hash ve boyutunu akış halinde hesapla; içeriğini yorumlama.
4. SQLite katalog sürümlerini ve iki kayıt arasındaki manifest, kontrolör ailesi ve kullanıcı girdiği KSS bilgisi farklarını göster.
5. Bozuk ZIP, path traversal, hash uyuşmazlığı, sürüm farkı, bilinmeyen DAT alanı ve önceki faz regresyonlarını otomatik sınayıp kanıtları raporla.

Bu fazın kabul sınırı yerel dosya kataloglama ve karşılaştırmadır. Kontrolör yedeği doğruluğu, MADA alanlarının gerçek KUKA anlamı, imajın açılabilirliği ve kontrolöre geri yükleme kapsam dışıdır.
