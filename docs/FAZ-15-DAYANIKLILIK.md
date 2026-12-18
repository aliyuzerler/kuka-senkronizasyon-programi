# Faz 15 — sanal arıza ve yeniden başlatma kilidi

## Kapsam

Faz 15, Electron ana sürecindeki deterministik JavaScript modelidir. Her istek **bağımsız bir sanal deney** oluşturur; soket, PROFINET, kontrolör okuması, durdurma veya hareket komutu içermez. Örnek gözetmen yalnız model içindeki bir aktördür; ayrı bir güvenlik denetleyicisi ya da gerçek süreç değildir. `coordinator_crash` sanal heartbeat kaybını enjekte eder; işletim sistemi süreci gerçekten öldürülmez. Bir deneyin kilidi sonraki bağımsız isteğe kalıcı olarak taşınmaz. Uygulama gerçek saha kilidi değildir.

Sürüm 1 isteği yalnız `schemaVersion=1`, `command=run_virtual_resilience`, `robotCount=1..6`, `scenario=normal|coordinator_crash|link_loss|controller_freeze|data_corruption`, `operatorAction=none|acknowledge|restart` alanlarını kabul eder. Normal senaryoda yalnız `none` geçerlidir. Fazladan alan, 7 robot, donanıma yönelik `host`/`write` veya yabancı IPC çerçevesi reddedilir. Yanıtta `mode=simulation`, `source=virtual_supervisor_model`, sanal nanosaniye damgaları, durum, kilit, dönem, neden, robot durumları ve sıralı olay anlık görüntüleri bulunur.

## Sabit örnek zaman çizelgesi

Hazır mesajları R01'den başlayarak 10 ms ve robot başına 5 ms arayla oluşur. Son hazırdan 15 ms sonra grup birinci kez başlar. Altı robot için başlangıç 50 ms'dir. Arıza 70 ms'de enjekte edilir. Sanal koordinatör heartbeat kaybı, son robot bağlantı kaybı ve son robot kontrolör donması 20 ms sanal gözlem zaman aşımından sonra, yani 90 ms'de algılanır. Veri bozulması R son robotun `sequence=4` mesajının checksum'u korunup alınan mesajda `sequence=5` yapılarak oluşturulur; SHA-256 karşılaştırması 70 ms'de uyuşmazlık verir. Bu süreler ölçülmüş Ethernet/PROFINET veya KSS değerleri değildir.

Her algılamada tüm robotların sanal grup durumu `cancelled`, `restartLocked=true` olur. 10 ms sonra enjekte edilen otomatik yeniden başlama denemesi `blocked_by_interlock` olarak kaydedilir; `complete` olayı yazılmaz. `operatorAction=acknowledge` için 20 ms sonra arızanın giderildiği *varsayılır*, 30 ms sonra operatör onayı kilidi açar ama grup iptal durumunda kalır. `operatorAction=restart` ayrıca 40 ms sonra açık elle istek, yeniden hazır mesajları, yeni bariyer, ikinci başlangıç ve tamamlama üretir. Kullanıcının seçimleri tek bir örnek senaryonun önceden tanımlı olaylarıdır; gerçek kontrolör hazır/clear/onay ölçümü değildir.

Olaylarda `eventSeq` 1'den artar; `simTimeNs` monoton azalmayan sanal zamandır. Her olay grup, koordinatör, kilit, dönem ve tüm robotların o andaki durumunu kopyalar. Faz 10'un hazır bariyeri bu fazın koduna bağlanmış bir çalışma zamanı motoru değildir; aynı örnek kural burada yeniden uygulanır. Faz 14 çarpışma denetimi, Faz 13 fizik süreci ve gerçek robot telemetrisi de bu olay modeline bağlı değildir.

Kod: [model](../apps/desktop/resilience.cjs), [arayüz](../apps/desktop/src/ResiliencePanel.tsx), [birim testleri](../apps/desktop/src/resilience.test.ts). [Ayrıntılı test raporu](../reports/FAZ-15-TEST.md) sonuçları ve engelleri kaydeder.
