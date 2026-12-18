# Matematik ve ölçümler
Ortak parça hedefinden robot TCP hedefi: B_i_T_TCP = inverse(W_T_B_i) * W_T_P * P_T_TCP_i.
Dönüşümler SE(3), uzunluk metre, açı radyan; arayüz mm ve derece gösterebilir. Faz 11'de yalnız kaynaklı referans modelin örnek yolları ortak süreye yeniden zamanlanır. PTP için eklem hızı/ivmesi/jerk, LIN/CIRC için TCP öteleme hızı/ivmesi/jerk üst sınırları analitik olarak denetlenir. Çarpışma ve LIN/CIRC sürekli eklem dinamiği denetimi henüz uygulanmaz.
Ölçümler: zaman farkı, göreceli TCP konum/yönelim hatası, takip hatası, temas kuvvetleri, tork, fizik adımı ve işlem gecikmesi.
Başlangıç araştırma hedefleri: ideal simülasyonda 1 ms zaman farkı, 0.1 mm göreceli poz ve 0.1 derece yönelim hatası. Bunlar saha garantisi veya emniyet sınırı değildir. Fizik adımı 1 ms başlangıç seçeneği; yakınsama analiziyle doğrula.

Faz 09 ağ deneyinin sanal saati, olay sırası, cihaz damgası ve eski veri ret kuralı [Faz 09 sözleşmesinde](FAZ-09-SANAL-AG.md) tanımlıdır. Bu deney fizik adımı veya robot TCP eşzamanlılığı ölçmez; yukarıdaki araştırma hedeflerine ulaşıldığı sonucu çıkarılamaz.

Faz 10 sanal hazır bariyeri ve ortak durum geçişi [ayrı sözleşmeyle](FAZ-10-ZAMAN-KOORDINASYONU.md) uygulanır. Buradaki aynı sanal başlangıç damgası gerçek robotların aynı anda harekete başladığını göstermez; hareket ve TCP hata ölçümleri sonraki fazların konusudur.

Faz 11 [yörünge sözleşmesi](FAZ-11-YORUNGE.md), sabit referans yolların aynı sanal bitiş zamanına yerleştirildiğini gösterir. Bu plan Faz 10 bariyerine bağlanmadı; fiziksel robotların konum, hız veya eşzamanını ölçmez.

Faz 12 [ortak parça sözleşmesi](FAZ-12-GEOMETRI.md), her robotun baz çerçevesindeki TCP hedefini dünya parça pozu ve parçaya bağlı TCP kavrama pozundan hesaplar. Örnek baz hatasının TCP hedefindeki etkisi modellenir; bu bir ölçülmüş kalibrasyon veya gerçek robot takibi değildir.

Faz 13 [kavrama sözleşmesi](FAZ-13-KAVRAMA.md), sabit örnek pad'ler arasında parça tutma ve bırakma fiziğini MuJoCo'da hesaplar. Bu model önceki fazların yörünge veya bariyeriyle bağlı değildir; hareketli taşıma veya gerçek robot eşzamanı ölçümü değildir.

Faz 14 [çarpışma sözleşmesi](FAZ-14-CARPISMA.md), Faz 11'in eklem örnekleri arasında tanımlanan doğrusal eklem geçişini örnek bağlantı kapsülleri ve statik küreler üzerinde muhafazakâr hareket sınırı ile tarar. Gerçek kontrolör LIN/CIRC yolu, dinamik taşınan parça ve saha geometrisi bu kabul kararına dahil değildir.

Faz 15 [dayanıklılık sözleşmesi](FAZ-15-DAYANIKLILIK.md), sanal grup arızası sonrası iptal ve yeniden başlatma kilidini olay dizisi olarak gösterir. Bu deney Faz 10 bariyerine veya gerçek robotlara bağlı bir çalışma zamanı emniyet zinciri değildir.

Faz 16 [performans sözleşmesi](FAZ-16-PERFORMANS.md), yazılım iş yükü, Electron IPC ve MuJoCo adımının bu makinede ölçülmüş süre dağılımlarını verir. 5 ms fizik model zamanı duvar saati değildir; ölçüm gerçek zamanlılık ya da saha senkronizasyonu kanıtı değildir.
