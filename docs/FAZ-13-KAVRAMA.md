# Faz 13 — Örnek kavrama ve yük paylaşımı sözleşmesi

16 Aralık 2026. Bu deney, MuJoCo 3.6.0 içinde yalnız **örnek parça ve sabit kavrayıcı yüzeyleri** kullanır. Gerçek KUKA robot kolu, mafsal torku, gripper mekanizması, parça geometrisi veya hücre kalibrasyonu modellenmez. [Sabit senaryo](../scenarios/phase13-grip-fixture.json) SHA-256 `5a352903cae32b8923cfa539335764f9b84ca9db603245ffef87849b341c1887` ile doğrulanır.

## Fizik modeli ve senaryolar

Parça 1 kg, 0,2 × 0,2 × 0,1 m kutudur; merkez başlangıçta dünya Z=0,55 m. Yerçekimi −9,81 m/s², zemin Z=0. İki kavrayıcıda her X yüzünde bir statik pad, altıda her yüzde Y=−0,06/0/+0,06 m konumlarında üç pad vardır. Pad merkezi X=±0,1195 m; başlangıç temas iç içe geçmesi 0,5 mm. Pad ve parça temas sürtünmesi 1,5, MuJoCo `solref="0.05 1"`, `solimp="0.98 0.99 0.001"`. Bunlar **örnek parametrelerdir**; gerçek kavrayıcıya veya malzemeye ait ölçüm değildir. Fizik adımı 5 ms; 300 adım/1,5 s çalışır. Yanıt 0, 0,1, 0,25, 0,5, 1,0 ve 1,5 s anlarını içerir.

| Mod | MuJoCo temsili | Ölçülebilen sonuç |
|---|---|---|
| `rigid` | Parçadan 2 veya 6 sabit ankra ayrı `weld` eşitlik kısıtı | Parça poz sapması ve her `weld` için çözücü çarpanları. Temas yoktur. Birden fazla tutarlı weld bile artıklıdır; bu çarpanlar fiziksel robot yük payı değildir. |
| `contact` | Serbest parça ile 2/6 sabit pad arasında sürtünmeli, yumuşak temas | `mj_contactForce` ile temas kuvveti, parça kütle merkezine göre temas momenti ve göreli pad/parça sapması. |
| `com_shift` | `contact` ile aynı; inertial kütle merkezi parça yerel X'te +30 mm | Sağ/sol dikey temas payı ve moment değişimi. |
| `grip_loss` | `contact` ile başlar; 100. adımda (0,5 s) **tüm** pad çarpışmaları devre dışı | Kuvvet sıfırlanması, serbest düşüş ve zemin teması. Tek kavrayıcı kaybı bu modda sınanmaz. |
| `overconstraint` | İki rijit hedef arasında örnek 5 mm uyuşmazlık, kabul toleransı 1 mm | MuJoCo'ya verilmeden `incompatible_rigid_grip_targets` reddi. Çelişkili weld ile çalışma iddiası yoktur. |

Temas kuvveti yerel temas çerçevesinden dünya çerçevesine çevrilir ve pad başına toplanır. Temas momenti temas kuvvetinin parça kütle merkezine kolu ve temasın yerel moment bileşeninden hesaplanır (`N·m`). `weldSolverMultipliers` yalnız rijit modda MuJoCo eşitlik kısıtı satırlarının çözücü değerleridir; temas kuvveti veya sensör değildir. `gripRelativePositionErrorM`, başlangıçtaki pad merkezinin parça yerel çerçevesindeki referans yerine göre mevcut sapmadır. Gerçek TCP takip hatası değildir. Kuvvet dengesi ve moment toplamı yalnız sabit, durağan örnek model için raporlanır.

## Sürümlü arayüz

Python tek satır, en fazla 4 KiB JSON kabul eder: `{schemaVersion:1,command:"grip_fixture",gripCount:2|6,mode:"rigid"|"contact"|"com_shift"|"grip_loss"|"overconstraint"}`. Bilinmeyen alan, 7 robot, ağ/robot komutu veya bozuk fixture hash'i reddedilir. Electron `studio:grip:run:v1` IPC kanalı yalnız ana pencere çerçevesine ve aynı tam izin listesine açıktır; alt süreç 10 s ve 200 kB yanıt sınırındadır. Yanıt kaynak/fixture özeti, motor sürümü, 5 ms fizik adımı ve altı örnek kare içerir. IP, PROFINET veya KRC servis bağlantısı bu işlemde kullanılmaz.

Three.js görünümü MuJoCo'dan dönen ayrık parça pozlarını ve sabit pad/zemin geometrisini gösterir. Bu, MuJoCo fizik sonucunun **örnek kare önizlemesidir**; MuJoCo görüntüleyicisi veya sürekli robot animasyonu değildir. Önceki Faz 12'nin parça/TCP hedefleri bu modele bağlanmadı. Tutma deneyinde hareketli taşıma yolu, aktüatör, motor torku, robot gövdesi/eklem kinematiği, altı robot arası çarpışma ve gerçek yük paylaşımı yoktur. Sonuçlar yalnız bu sabit parametreli örnek deney için geçerlidir.
