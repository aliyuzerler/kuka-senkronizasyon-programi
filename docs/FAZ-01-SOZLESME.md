# Faz 01 arayüz ve veri sözleşmesi

Bu belge Faz 01 teslim anındaki sözleşmeyi kaydeder. Güncel Faz 02 uygulaması ikinci bir senaryo yöntemi açar. Güncel sözleşme `FAZ-02-SOZLESME.md` dosyasındadır.

## Electron IPC v1

Arayüz, ön yükleme katmanından yalnızca `window.studio.getStatus()` işlevini çağırabilir. İşlev `studio:status:v1` kanalına argümansız istek gönderir. Ana süreç, isteğin yalnızca uygulamanın ana penceresinin ana çerçevesinden ve beklenen yerel dosya adresinden geldiğini doğrular. Ek argüman ve farklı gönderen reddedilir. Genel amaçlı IPC gönderme işlevi arayüze açılmaz.

Yanıt nesnesi `{ schemaVersion: 1, mode: "simulation", core: "ready" | "unavailable", database: "ready" | "unavailable", coreDetail: string }` biçimindedir. `ready` yalnızca ilgili bileşen çalıştığında verilir. Bu yanıt hareket veya fizik doğrulaması değildir.

## C++ süreç protokolü v1

Ana süreç çekirdeğe standart girdi üzerinden tek satır gönderir.

`{"schemaVersion":1,"command":"health"}`

Çekirdek başarılı yanıtı standart çıktıda tek satır olarak verir.

`{"schemaVersion":1,"status":"ready","mode":"simulation"}`

Bu ilk sürümde istek metni birebir eşleşmelidir. Başka istek `unsupported_request` hatası ve çıkış kodu 3 üretir. Hareket komutu uygulanmamıştır. Sağlık yoklaması için iki saniyelik zaman aşımı vardır. Protokolün genişletilmesi yeni şema doğrulaması gerektirir.

## SQLite metadata v1

Uygulamanın kullanıcı veri dizinindeki `metadata.sqlite` dosyası `metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL)` tablosunu içerir. `schemaVersion` değeri `1` olmalıdır. Farklı sürümlü dosya açılışta `unavailable` durumuna düşer. Faz 01'de robot modelleri veya telemetri henüz depolanmaz.
