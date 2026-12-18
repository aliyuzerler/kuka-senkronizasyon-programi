# Faz 16 uygulama planı

1. Kullanıcının en fazla altı robot sınırını koru. Uygulamada 1/3/6 robotu ölç; 12/24 eşdeğer yükü yalnız 2/4 bağımsız altı robot oturumuyla çevrimdışı stres olarak çalıştır ve tek koordineli hücre sonucu diye sunma.
2. Monoton duvar saatiyle p50/p95/p99/maksimum gecikme, CPU zamanı ve süreç RSS belleğini ölçen sürümlü benchmark ekle. IPC süresini renderer–Electron ana süreç çağrısıyla ayrı ölç.
3. MuJoCo fizik adımı için Python'da ayrı ve açıkça etiketlenmiş altı pad örnek fixture benchmark'ı kur. Fizik model zamanı ile hesaplama süresini karıştırma.
4. Tekrarlı ölçüm ve sınırlı uzun süreli çalışma yap; ham örnekleri, bellek eğilimini, ortamı ve ölçüm belirsizliklerini kaydet. Gerçek zamanlılık, PROFINET veya saha senkronizasyonu başarımı iddiası çıkarma.
5. Performans sekmesini yalnız 1/3/6 uygulama sınırıyla aç. Strict IPC, otomatik testler, temiz derleme ve raporları tamamla.
