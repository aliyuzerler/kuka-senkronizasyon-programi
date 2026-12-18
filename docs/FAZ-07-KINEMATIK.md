# Faz 07 kinematik sözleşmesi (v1)

## Modelin kapsamı ve kaynağı

Faz 07, yalnızca açıkça adlandırılmış `reference-kr6r900sixx` modeli üzerinde hesap yapar. Model, [ROS-Industrial KUKA Experimental](https://github.com/ros-industrial/kuka_experimental) içindeki KR 6 R900 sixx Xacro dosyasından üretilmiş [sabit URDF kopyasından](https://gist.github.com/gavanderhoorn/cfea4a8238e39a0c3b0a5c56d979c4d4/bf6424c286b5eb7224f7f294898e09d71536b387) alınmıştır. Yerel dosya `models/reference/kr6r900sixx.urdf`; SHA-256 `0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520`. Çalışma anında karma yeniden hesaplanır ve uyuşmazlıkta model yüklenmez. Hesaplamada ağ, kontrolör, sürücü veya fiziksel robot kullanılmaz.

Bu model kullanıcı hücresindeki herhangi bir robotla eşleştirilmemiştir. KRC2 ve KRC4 kontrolör ailesi, kolun kinematik modelini belirlemez. Sahadaki model, MADA, eksen limitleri, baz, takım ve harici eksenler ayrıca doğrulanmalıdır. Kaynak URDF'deki joint limitleri referans model için geçerlidir; gerçek hücre güvenlik limiti kabul edilmez. [KUKA ROS model deposu](https://github.com/kuka-ros/kuka_robot_descriptions) da model dönüşümlerinin fiziksel robotla karşılaştırılmasını önerir.

## Uygulama ve birimler

- Hesap motoru [Pinocchio 4.1.0](https://anaconda.org/conda-forge/pinocchio), Python 3.12 ve NumPy ile; bağımsız çerçeve testi Eigen 5.0.1 ile çalışır. Sürümler `pixi.toml` ve `pixi.lock` ile sabittir. Windows ortamı `pixi install` ile `.pixi/envs/default` altında kurulur.
- Kinematik çerçevesi `base_link → tool0`; isteğe bağlı dünya dönüşümü `world → base_link` olarak yazılır. `worldToTool0 = worldToBase × baseToTool0`.
- Protokolde uzunluk metre, eklem açıları radyandır. UI derece girdisini radyana dönüştürür. Yönelim 3×3 sağ elli, determinantı +1 olan dönme matrisidir.
- Jacobian `tool0` yerel çerçevesinde 6×6 geometrik Jacobian'dır. En küçük tekil değer `< 1e-6` ise `nearSingular=true`. Doğrusal ve açısal satırların farklı birimleri nedeniyle bu eşik yalnızca sayısal göstergedir.
- IK, verilen başlangıç noktasından sınırlı, sönümlü yerel yinelemeli çözücüdür. `solved` yalnızca artık normu `< 1e-7` olduğunda döner. `no_solution_found`, matematiksel erişilemezlik kanıtı değildir. `unreachable` yalnızca URDF bağlantı ötelemelerinin toplamından türetilen koruyucu konum sınırı aşılırsa döner.

## Sürüm 1 istek/yanıt

Girdi tek satırlık JSON'dur; `schemaVersion:1` ve `modelId:"reference-kr6r900sixx"` zorunludur. Faz 07 komutları `model`, `fk`, `ik` idi; Faz 08'de [kaynaklı sahne](FAZ-08-DIJITAL-IKIZ.md) için `scene` ve robot başına eklem örneği alan `scene_samples` eklendi. Dosya yolu, IP, robot slotu veya hareket komutu kabul edilmez. Python süreci tek yanıt üretip kapanır; Electron IPC aynı allowlist ile doğrulanır.

| Komut | Zorunlu alanlar | Yanıt |
|---|---|---|
| `model` | ortak alanlar | joint adları, radyan limitleri, URDF karması, konum üst sınırı |
| `fk` | `jointRadians` (6 sayı); isteğe bağlı `worldToBase` (yalnız CLI) | `baseToTool0`, `worldToTool0`, Jacobian tekillik ölçüsü |
| `ik` | `targetBaseToTool0`, `seedRadians` (6 sayı) | `solved` ve eklemler/artık; `unreachable` ve sınır; veya `no_solution_found` |

Başarılı yanıtta `mode:"reference_simulation"`, `modelSha256`, `frame` ve `units` bulunur. Hatalı istekler `error` üretir ve CLI sıfır olmayan kodla çıkar. İstek en çok 16 KiB'dir. Masaüstü IPC `worldToBase` alanını henüz açmaz; koordinat dönüşümü CLI ve otomatik testte doğrulanır.

Örnek girdi: [phase07-reference-fk.json](../scenarios/phase07-reference-fk.json). CLI denemesi:

```powershell
$env:Path = (Join-Path (Get-Location) '.pixi\envs\default\Library\bin') + ';' + $env:Path
Get-Content scenarios\phase07-reference-fk.json | .\.pixi\envs\default\python.exe core\kinematics\reference_service.py
```

Kaynak modelin ağ, fizik, çarpışma veya senkron hareket doğrulaması bu fazın parçası değildir. Bunlar sonraki fazların ayrı test konularıdır.
