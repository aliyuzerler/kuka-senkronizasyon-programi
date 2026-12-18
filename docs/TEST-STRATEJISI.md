# Simülasyon ve test stratejisi

Bu belge, faz raporlarında bir gösterim ile fiziksel olarak anlamlı simülasyon sonucunun nasıl ayrılacağını belirler. Her fazın raporu o fazda gerçekten çalışan bileşenleri, test girdilerini, beklenen ve ölçülen sonuçları, kanıtı ve açık sorunları kaydeder.

| Faz | Test ortamı | Doğrulanacak davranış |
|---|---|---|
| 00 | Tarayıcıda çevrimdışı prototip | Envanter alanları ve ortak zaman çizelgesi gösterimi. Robot dinamiği veya gerçek kontrolör davranışı çıkarılamaz. |
| 01–02 | Electron masaüstü uygulaması, C++ koordinasyon çekirdeği ve sanal kontrolörler | IPC sözleşmesi, durum makineleri, bağımsız sanal robot örnekleri ve 1/3/6 yükü. |
| 03–06 | Masaüstü uygulaması ve sanal veri kayıtları | Çoklu panel, sınırlı KRL yorumlama, arşiv okuma, telemetri ve tekrar oynatma. |
| 07 | Kaynağı bilinen robot modeliyle kinematik testleri | İleri ve ters kinematik, eklem sınırları, dönüşüm ve tekillik sonuçları. |
| 08–09 | Three.js 3B görüntüleme ve ayrı süreçte MuJoCo fiziği | Hücre geometrisi, fizik ve görüntü saatlerinin ayrılması, ağ kusurlarında tekrarlanabilir deney. |
| 10–12 | Aynı 3B ve fizik ortamında koordinasyon senaryoları | Bağımsız sanal kontrolörlerde hazır olma ve başlatma; sınırlı yörüngeler; ortak parçaya göre altı TCP hedefi. |
| 13–15 | MuJoCo temas ve arıza senaryoları | Kavrama, yük paylaşımı, çarpışma, plan reddi, kopma ve grup iptali. |
| 16 | 1, 3 ve 6 robot için uygulama performansı; çevrimdışı bağımsız oturum stresi | CPU, bellek, örnek MuJoCo fizik adımı, IPC + sanal hesaplama gecikmesi ve zaman dağılımları. 12/24 eşdeğer yük yalnız 2×6/4×6 ayrı oturumdur. |
| 17–19 | Belgeli fizibilite, bağımsız karşılaştırma ve kurulum testi | Gerçek kontrolör için sürüm bazlı olanaklar, bağımsız kinematik karşılaştırması ve çevrimdışı dağıtım. |

Gerçekçi simülasyon için gerçek robotun modeli, eklem ve hız sınırları, bağlantı geometrisi, baz konumları, takım, parça, yük ve hücre engelleri gerekir. Kaynağı olmayan değerler örnek varsayım olarak etiketlenir. Bir 3B kolun ekranda hareket etmesi fizik doğrulaması sayılmaz. Simülasyon sonucu da gerçek hücre emniyet doğrulaması sayılmaz.

Faz 18'de [ayrı Eigen zinciriyle altı farklı referans poz karşılaştırması](FAZ-18-BAGIMSIZ-DOGRULAMA.md) yapıldı. Bu karşılaştırma Pinocchio ile aynı örnek URDF geometrisini paylaşır; algoritma hatalarını sınar, gerçek robot modelini veya saha doğruluğunu ölçmez. OfficeLite/RoboDK karşılaştırması yazılımlar henüz bulunmadığı için bloke.

Faz 19'da [Windows çevrimdışı dağıtım paketi](FAZ-19-KULLANIM.md) ZIP bütünlüğü, sabit dosya hash'leri, SBOM/lisans beyanları, kullanıcı dizinine kurulum, kurulu kopyadan altı robot demosu, Python/MuJoCo çalışması ve kaldırma ile sınandı. Aynı bilgisayardaki yalıtılmış kurulum temiz başka bir Windows makinesi veya saha kabulü yerine geçmez.

Kullanıcının daha sonraki talebi robot sayısını en fazla 6 ile sınırlandırdı. Başlangıç kitindeki 12 ve 24 robot örnekleri tarihsel referanstır ve güncel uygulamada reddedilir.

Zaman farkı, TCP göreli konum/yönelim hatası, izleme hatası, temas kuvveti, tork, fizik adımı ve hesaplama gecikmesi ilgili fazlarda ayrı ölçülür. Başlangıç hedefleri belgelerdeki araştırma hedefleridir. Ölçüm yapılmadan hedefe ulaşıldığı yazılmaz.
