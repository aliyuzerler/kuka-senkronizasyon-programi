# Faz 14 — örnek çarpışma taraması

## Kapsam ve veri

Bu modül, Faz 11'in sabit referans yolundaki 21 eklem örneğini Faz 08'in örnek hücre yerleşimine yerleştirip iki veya altı robot için 20 zaman aralığını inceler. Kinematik, Faz 07'deki `reference-kr6r900sixx` URDF zincirinden Pinocchio ile hesaplanır. Kaynak bütünlüğü SHA-256 ile sabitlenir:

| Girdi | SHA-256 |
|---|---|
| `models/reference/kr6r900sixx.urdf` | `0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520` |
| `scenarios/phase08-reference-cell.json` | `af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce` |
| `scenarios/phase11-reference-paths.json` | `90c90cb29a6d8e68807c00862addd9437b789f8b7bf97d6c2fdc2a70caec1455` |

Her robotun baz noktası, altı eklem kökeni ve `tool0` noktası yedi **örnek kapsül** ile bağlanır. Kapsül yarıçapı 0,025 m'dir. Faz 13'teki 0,2 × 0,2 × 0,1 m örnek kutunun geometrisi, çevreleyen 0,15 m yarıçaplı küre ile temsil edilir. Ayrı hücre engeli 0,1 m yarıçaplı örnek küredir. Bunlar gerçek robotun çarpışma mesh'leri veya ölçülmüş iş hücresi değildir. Kapsül yarıçapı gerçek KUKA kolunu güvenli biçimde çevrelediği varsayılmamalıdır. Parça ve engel bu fazda statiktir; Faz 13'teki düşme fiziğiyle birleştirilmemiştir.

## Süpürme ve karar

Ardışık her Faz 11 örneği arasında **eklem açılarının doğrusal enterpolasyonu** tanımlanır. URDF'deki seri eklem köken uzaklıkları toplamı `L` için her zincir noktasının aralık içindeki yer değiştirmesi en çok `L × Σ|Δqᵢ|` olur. İki bağlantı için başlangıçtaki en kısa doğru parçası uzaklığından iki kapsül yarıçapı ve iki robotun bu hareket sınırı çıkarılır. Robot–parça/hücre için doğru parçası–nokta uzaklığından ilgili yarıçaplar ve robotun hareket sınırı çıkarılır. Alt sınır `≤ 0` olduğunda plan **reddedilir**; gerçek kesişim kanıtlanmamış olsa bile `swept_possible` yazılır. Başlangıç örneğinde kapsül/küre örtüşmesi varsa `sample_overlap` yazılır. Tüm aralıkların tüm çiftlerinde alt sınır pozitifse yalnız bu *tanımlı örnek geometri ve eklem enterpolasyonu* için `accepted` verilir. İlk ret anında tarama durur; yanıtın `minimumClearanceLowerBoundM` alanı yalnız o ana kadar kontrol edilen çiftleri kapsar.

Faz 11'in LIN/CIRC TCP hedefleri arasında fiziksel kontrolörün uygulayacağı Cartesian yol, bu eklem enterpolasyonuyla aynı olduğu iddia edilmez. Denetim gerçek kontrolörün yolu, hız profili, takım/taşınan parçanın dinamik pozu, kendi kendine çarpışma, kablo, fikstür veya emniyet mesafesi için geçerli değildir. `accepted` bir hareket izni veya emniyet sertifikası değildir.

## Sürümlü IPC sözleşmesi

İstek yalnız `{ "schemaVersion":1, "command":"check_reference_collision", "robotCount":2|6, "scenario":"clear"|"robot_robot"|"robot_part"|"robot_cell" }` alanlarını kabul eder. `robot_robot` R02 bazını R01 ile üst üste koyar; `robot_part` örnek küreyi R01 yolunun sonuna, `robot_cell` hücre küresini R01 yolunun sonuna taşır. Bu üç senaryo kontrollü olumsuz testtir; saha yerleşimi değildir. Yanıt `schemaVersion`, sabit kaynak SHA'ları, `mode=reference_simulation`, `source=illustrative_capsule_sweep`, yarıçaplar, taranan aralık sayısı, `accepted/rejected`, ilk ret türü/zaman aralığı ve 3B önizleme noktalarını içerir. Zaman damgaları monoton nanosaniyedir; uzunluk metre, eklem açıları radyandır. İstek gerçek robot IP'si, portu veya yazma/hareket komutu taşımaz. Electron ana pencere dışından IPC çağrısı ve fazladan alanlar reddedilir.

Kod: [çekirdek](../core/planning/collision_service.py), [Electron köprüsü](../apps/desktop/collision.cjs), [arayüz](../apps/desktop/src/CollisionPanel.tsx). [Test raporu](../reports/FAZ-14-TEST.md) gözlenen sonuçları ve açık konuları kaydeder.
