# Faz 15 uygulama planı

1. Faz 10'un sanal bariyerini değiştirmeden, ayrı ve sürümlü bir arıza/yeniden başlama modeli oluştur. 1–6 robot, normal çalışma ve dört arıza senaryosu desteklensin.
2. Sanal zamanlı olay kaydı, açık durum geçişleri ve tüm grup için iptal/kilit uygula. Koordinatörün sanal çökmesinde bağımsız *örnek gözetmen* heartbeat kaybını algılasın; gerçek emniyet fonksiyonu olarak sunulmasın.
3. Bağlantı ve kontrolör donması için ayrı gözlem zaman aşımı; veri bozulması için gerçek checksum karşılaştırması kullan. Otomatik yeniden başlatma girişimini kaydet ve kilitle.
4. Operatör onayı olmadan kilit açılmasın. Örnek koşullar temizlenip onay verildiğinde yalnız açıkça istenen yeniden başlatma uygulansın.
5. Strict IPC, masaüstü sekmesi, birim/entegrasyon testleri, temiz derleme ve ayrıntılı test raporu oluştur. Gerçek robot ağına veya hareket yoluna dokunma.

Kabul yalnız bu sanal olay modeli için verilir. Saha ağ kaybı, KRC2/KRC4 denetleyici davranışı ve bağımsız emniyet zinciri BLOCKED kalır.
