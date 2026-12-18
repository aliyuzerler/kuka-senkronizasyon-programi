# Faz 04 geliştirme raporu

15 Aralık 2026. Faz 03 raporunda 1/3/6 sanal pendant, ağ envanteri ve yerel TCP port yoklaması PASS, kullanıcı deneyi beklemede. Bu aşama kullanıcının devam talebi üzerine başlatıldı. [Plan](FAZ-04-PLAN.md) ve [arayüz sözleşmesi](../docs/FAZ-04-SOZLESME.md) kapsamı belirler.

## Uygulama

- `apps/desktop/krl.cjs` SRC/DAT yapısını, ad eşleştirmesini, nokta referanslarını ve PTP/LIN/CIRC/WAIT alt kümesini çözümler. AST ve satır numaralı hatalar üretir. Sanal izde yalnızca `WAIT SEC` sanal zamanı ilerletir; hareket komutları sembolik olaydır.
- `apps/desktop/src/KrlStudio.tsx` yerel Monaco editörü, SRC/DAT sekmeleri, doğrulama, AST özeti, iz, kayıtlı sürüm seçimi, fark görünümü ve sürümü geri alma arayüzünü ekler. `krl-files.ts` açık UTF-8 veya Windows-1252 seçimiyle dosya içe alır.
- `apps/desktop/metadata.cjs` metadata şemasını 3'e yükseltir ve `krl_revisions` tablosunda değişmez sürümler saklar. Önceki sürüm 1 ve 2 verileri taşınır. Kaydetme geçersiz belgeyi ve eski `expectedVersion` değerini reddeder.
- `apps/desktop/ipc.cjs`, `preload.cjs`, `main.cjs` KRL için ana çerçeveye bağlı sürüm 1 çağrılarını ekler. Ağ ve KRL veritabanı yazmaları tek kuyruktan geçer. KRL çağrılarının hiçbirinde gerçek robot ağına erişim veya hareket komutu yoktur.
- `scenarios/krl/DEMO.SRC` ve `DEMO.DAT` düzenleyicideki örneği dosya olarak verir. `README.md` güncellendi. Robot sayısı sınırı altı olarak kaldı.

## Bağımlılıklar ve komutlar

`apps/desktop` içinde `pnpm add monaco-editor@0.58.0` ve `pnpm add -D playwright@1.58.2` çalıştırıldı. Playwright önceki entegrasyon betiğinde kullanılıyordu fakat doğrudan bağımlılık olarak tanımlı değildi. Monaco ESM ve Vite worker entegrasyonu [Microsoft'un resmi ESM kılavuzuna](https://github.com/microsoft/monaco-editor/blob/main/docs/integrate-esm.md) dayanır. Çalışan paket düzeninde `editor/editor.api.js` ve `editor/editor.worker.js?worker` içe aktarımları kullanıldı. `pnpm run build` TypeScript ve Vite üretim derlemesini tamamladı. Paket 3.06 MB ana JavaScript, 314 KB editör worker üretir; Vite büyük parça uyarısı verir.

`pnpm test`, temiz `cmake -S core -B core/build-phase04-clean -G Ninja` ve derleme, `ctest`, C++ protokol testi, Playwright Electron entegrasyonu ve eski HTML regresyonları çalıştırıldı. Sonuçlar ve her komutun kanıtı [bağımsız test raporunda](FAZ-04-TEST.md).

## Gözlenen ve çözülmüş sorunlar

İlk derlemede Monaco'nun eski alt yol içe aktarımı çözümlenmedi. Kurulu 0.58.0 paketinin dışa aktarma yoluna geçildi; derleme ve Electron testi geçti. İlk CTest denemesinde MinGW çalışma DLL'leri bu oturumun PATH değişkeninde olmadığı için `simulated_controllers` başlatılamadı. MinGW `bin` dizini test sürecinin PATH değişkenine eklenip temiz yapıdaki 3/3 CTest yeniden çalıştırıldı. Electron entegrasyonunda kaydedilmemiş örnek belgeyi kapatma onay penceresi test tarafından kabul edildi; ardından sürüm açma ve geri alma akışı geçti.

## Açık konular

KRL alt kümesi gerçek KSS derleyicisiyle karşılaştırılmadı. Nokta sabitleri kinematik hesapta kullanılmıyor. Hareket süreleri ve gerçek fizik yoktur. Gerçek robot programı yükleme, PROFINET IO ve KUKA TCP mesajları uygulanmadı. Monaco parçası dağıtım boyutunu büyüttü; açılış performansı ayrıca ölçülmedi. Kullanıcının Faz 04 uygulama deneyi bekleniyor.

## Değişen dosyalar

`apps/desktop/krl.cjs`, `metadata.cjs`, `main.cjs`, `ipc.cjs`, `preload.cjs`, `package.json`, `pnpm-lock.yaml`, `desktop-integration.cjs`, `src/KrlStudio.tsx`, `src/krl-files.ts`, `src/main.tsx`, `src/style.css`, `src/krl.test.ts`, `src/krl-files.test.ts`, `src/metadata.test.ts`, `src/ipc.test.ts`, `docs/FAZ-04-SOZLESME.md`, `scenarios/krl/DEMO.SRC`, `scenarios/krl/DEMO.DAT`, `README.md` ve `reports/FAZ-04-*`.
