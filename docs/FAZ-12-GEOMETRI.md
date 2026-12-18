# Faz 12 — Ortak parça geometrisi sözleşmesi

16 Aralık 2026. Bu hizmet, sabit kaynaklı referans URDF ve [örnek hücre yerleşimi](../scenarios/phase08-reference-cell.json) üzerinde dünya (`W`), robot bazı (`Bᵢ`), örnek parça (`P`) ve TCP (`TCPᵢ`) pozlarını hesaplar. Tüm pozlar sağ elli SE(3), ötelemeler metre, açılar radyandır. Fiziksel robot, gerçek takım ve parça kalibrasyonu kullanılmaz.

## Dönüşüm zinciri

Her robotun hedefi `Bᵢ_T_TCPᵢ = inverse(W_T_Bᵢ) × W_T_P × P_T_TCPᵢ`. Yerleşimde `W_T_Bᵢ`, metre cinsinden baz ötelemesi ile Z ekseni çevresindeki `baseYawRadians` değerinden gelir. İstekte dünya parça pozu `W_T_P` ve robot başına parça ile TCP arasındaki `P_T_TCPᵢ` konum/yönelim matrisi bulunur. Sonuç `targetBaseToTcp` ve `desiredWorldToTcp` pozlarını taşır. Pinocchio yerel IK çözümü 250 yineleme/eklem sınırlarıyla denenir; çözülmezse bütün istek açık hatayla reddedilir. Nominal FK ile hedef arasındaki konum/yönelim artığı ayrıca verilir.

Sabit [phase12-reference-part.json](../scenarios/phase12-reference-part.json) senaryosu [üretici betikle](../scenarios/build_phase12_fixture.py) aynı kaynaklı URDF'nin altı erişilebilir örnek eklem pozundan türetilmiştir. Senaryo SHA-256 `dd52ed38a02e38ff9c1cb0b92271200cebdd2923f44a4c85b3e8c5384607803d`; model SHA-256 `0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520`, yerleşim SHA-256 `af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce`. Üç dosya çalışma anında doğrulanır. Senaryodaki “kavrama” pozları gerçek parçadan ölçülmedi; erişilebilir referans örneği üretmek için oluşturuldu. Bu nedenle küçük IK artığı gerçek kavrama doğruluğu kanıtı değildir.

## Sürümlü arayüz ve kalibrasyon deneyi

Python tek satırlık, en fazla 64 KiB JSON alır: `{schemaVersion:1, command:"coordinate_reference_part", modelId, layoutSha256, robotCount:2..6, worldToPart, grips, calibrationError}`. Bilinmeyen alanlar, bozuk dönme matrisi, sıra/kimlik uyuşmazlığı, 7 robot, aşırı kalibrasyon girdisi ve erişilemeyen hedef reddedilir. `calibrationError` ya `null` ya da tek bir robot için dünya çerçevesinde `worldTranslationM` (en fazla 0.05 m) ve baz Z dönüşü `yawRadians` (mutlak en fazla 0.1 rad) olur. Pertürbe baz ile aynı IK eklem sonucu tekrar dünya çerçevesine taşınır. `perturbedError` hedef dünya TCP'sine göre konum (m) ve dönme farkı (rad) normudur. Bu bir **enjekte edilmiş hata hesabıdır**, ölçülmüş kalibrasyon hatası değildir.

Electron `studio:part-geometry:run:v1` kanalı yalnız ana pencere çerçevesinden `{schemaVersion:1,command:"coordinate_reference_fixture",robotCount:2|6,calibrationMode:"none"|"r02_shift_5mm"|"r02_yaw_2deg"}` kabul eder. Sabit fixture hash ile doğrulanır; işleme IP, dosya yolu, KRL veya robot yazma komutu geçmez. Alt süreç 10 s ve 200 kB yanıt sınırına tabidir. Yanıtta sürüm, model/yerleşim özeti ve robot kimlikleri denetlenir.

Masaüstündeki **Parça geometrisi** sekmesi iki ve altı robotu karşılaştırır. `R02 dünya X +5 mm` deneyi yaklaşık 5 mm TCP konum farkı; `R02 baz açısı +2°` deneyi örnek TCP'de yaklaşık 32.007 mm konum ve 2° yönelim farkı verir. 3B görünüm baz noktalarını, hedef TCP noktalarını ve yalnız görsel bir parça küpünü gösterir. Bu küp gerçek parça geometrisi veya çarpışma modeli değildir.

Faz 11 yolları bu yeni hedeflere göre yeniden planlanmadı; Faz 10 bariyeriyle eşzamanlı yürütme yoktur. KRC2/KRC4 uygulama protokolü, PROFINET IO iletişimi, gerçek baz/takım ölçüleri ve fiziksel robot hareketi hâlâ doğrulanmadı. Sahadaki robotlara IP girilmesi bu hesapların onlara gönderilmesini sağlamaz.
