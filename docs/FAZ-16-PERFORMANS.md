# Faz 16 — ölçülmüş yazılım performansı

## Kapsam ve sınır

Uygulama **en fazla altı robotu** tek sanal oturumda kabul eder. Performans sekmesinde yalnız 1/3/6 robot seçilir. Çevrimdışı 12/24 eşdeğer yük, sırasıyla **2/4 bağımsız altı robot oturumu** olarak oluşturulur; tek 12/24 robot hücresi, ortak bariyer veya gerçek kontrolör bağlantısı değildir. Uygulamanın 12/24 `robotCount` isteği reddedilir. Bu ayrım kullanıcının altı robot sınırını korur.

Sürüm 1 IPC isteği yalnız `schemaVersion=1`, `command=benchmark_virtual`, `robotCount=1|3|6`, `sessionCount=1|2|4`, `iterations=100|200|500` alanlarını kabul eder. `sessionCount>1` yalnız `robotCount=6` ile geçerlidir. Fazladan `host`/`write`, hareket komutu, 7/12/24 robot sayısı ve yabancı pencere çerçevesi reddedilir. Yanıtta `mode=simulation`, `source=measured_host_virtual_sessions`, oturum başına robot sayısı, bağımsız oturum sayısı, ham sürelerden hesaplanan p50/p95/p99/maksimum, süreç CPU zamanı, süreç RSS/JS heap örnekleri ve fizik alt ölçümü yer alır.

## Ölçüm yöntemleri

Node ana süreç iş yükünün her örneği **50 tekrar** içerir. Her tekrarda oturum başına Faz 10 normal sanal bariyer ve Faz 15 sanal bağlantı kaybı hesaplanır. İş yükü süresi `process.hrtime.bigint()` ile; süreç CPU zamanı `process.cpuUsage()` ile; RSS ve JS heap `process.memoryUsage()` ile ölçülür. 20 ısınma çağrısı ölçüme alınmaz. Örnek gecikmeleri **50 tekrarın toplam süresidir**, tek robot çevrim süresi değildir. CPU ve RSS süreç kapsamındadır; Electron ana süreçte diğer işler etkileyebilir. Windows CPU zamanının çözünürlüğü kısa koşularda kaba olabilir; CPU yüzdesi gerçek zaman garantisi diye yorumlanmaz.

IPC ölçümü Electron renderer içinde `performance.now()` ile `window.studio.runCoordination(...)` çağrısının başından yanıtına kadar 100 turda yapılır. Bu **IPC + sanal koordinasyon hesaplaması + zamanlayıcı etkisidir**; salt taşıma gecikmesi değildir. 2/4 oturumluk ölçümde `Promise.all` çağrı grubunun tamamlanma süresi alınır, her çağrının tekil süresi değil. `performance.now()` çözünürlüğü görünen sonuçları yuvarlayabilir.

Fizik ölçümü, Faz 13'ün hash ile sabitlenmiş **altı pad örnek parça** fixture'ını ayrı Python/MuJoCo sürecinde çalıştırır. 20 ısınma adımından sonra her bağımsız fixture için 1000 `mj_step` çağrısı `time.perf_counter_ns()` ile zamanlanır. Fizik modelinin adımı **5 ms sanal fizik zamanı**dır; ölçülen µs değerleri bilgisayarın bu adımı *hesaplama süresidir*. Fixture hareketli robot gövdesi içermez. 2/4 fixture yine bağımsız kopyalardır. Python süreç RSS'i Windows Process Memory API ile örneklenir; CPU süresi `time.process_time_ns()` ile alınır.

Tüm p50/p95/p99 değerleri sıralı örneklerde `ceil(N × yüzde/100)` sıra yöntemidir. Maksimum gözlenen tek örnektir. Sayılar bu bilgisayar ve o anki yük için gözlemdir; işletim sistemi yükü sabitlenmedi, gerçek zamanlı çekirdek kullanılmadı. Gerçek KRC2/KRC4 telemetrisi, PROFINET çevrim gecikmesi, TCP uygulama protokolü, kol fiziği veya altı robotun fiziksel senkronu ölçülmedi.

## Tekrar ve süreli çalışma

[`phase16-benchmark.cjs`](../apps/desktop/phase16-benchmark.cjs), 1/3/6 tek oturum ve 2×6/4×6 bağımsız oturum için beşer koşu yapar; her koşu 200 örnek × 50 tekrar ve ayrı fizik fixture'ı içerir. Sonra bir altı robot oturumunu 60 saniye sürekli çalıştırıp RSS/heap eğilimini kaydeder. Ham veriler [benchmark JSON](../reports/FAZ-16-benchmark-raw.json) ve [Electron IPC JSON](../reports/FAZ-16-ipc-raw.json) dosyalarındadır. Bu 60 saniyelik çalışma saatler/günler boyunca kararlılık veya bellek sızıntısı yokluğu kanıtı değildir. Ayrı çöp toplama tanısı [burada](../reports/FAZ-16-memory-diagnostic.json) kayıtlıdır.

Kod: [Node ölçüm modülü](../apps/desktop/performance.cjs), [MuJoCo adım ölçümü](../core/physics/step_benchmark.py), [arayüz](../apps/desktop/src/PerformancePanel.tsx). [Faz 16 test raporu](../reports/FAZ-16-TEST.md) gözlenen sonuçları ve açık konuları listeler.
