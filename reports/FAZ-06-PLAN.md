# Faz 06 uygulama planı

15 Aralık 2026. Faz 05 otomatik testleri PASS; kullanıcı son talebinde bu koşulla Faz 06'ya geçilmesini açıkça onayladı. Girdi [Faz 06 geliştirme](../prompts/FAZ-06-GELISTIRME.md) ve [test](../prompts/FAZ-06-TEST.md) tanımlarıdır.

1. Sanal çekirdeğin senaryo anlık görüntülerinden sürümlü telemetri örnekleri üret. Eksen, TCP, I/O ve gerçek kontrolör modu bilinmediğinde `null` kaydet; değer uydurma.
2. Robot başına sıra, sanal örnek zamanı, sanal alma zamanı, kaynak ve kaliteyi açıkça taşı. Eksik, yinelenen, sırasız ve gecikmiş örnekleri ayrı teşhis olayları olarak tanımla.
3. Telemetri oturumunu SQLite'da bütünlük özetiyle sakla. Tekrar oynatma kayıtlı örnekleri kullansın, çekirdeği tekrar çalıştırmasın.
4. En fazla altı robot için UI'da kaydetme, oturum seçme, adım seçme ve oynatma ekle. Veri türlerini ve sınırları açıkça göster.
5. Bozuk örnekler, sıra ve zaman kusurları, kayıt/tekrar oynatma tutarlılığı, şema yükseltmesi, masaüstü ve önceki faz regresyonlarını test et.

Faz 06 sanal telemetri ve kayıt altyapısıdır. Gerçek robot eksenleri, TCP pozu, I/O ve alarmlar için belgeli salt okunur servis olmadan gerçek veri iddiası yapılmaz.
