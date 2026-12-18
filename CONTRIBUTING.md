# Katkı rehberi

Katkılarınız için teşekkürler.

## Hata bildirirken

- Hangi tarayıcıyı ve sürümünü kullandığınızı yazın.
- Açılamayan ya da yanlış görünen bir fatura varsa **gerçek faturayı paylaşmayın.** Firma adlarını, VKN/TCKN, adres, tutar ve ETTN gibi bilgileri değiştirip yalnızca sorunu gösteren yapıyı ekleyin.
- Ekranda görünen hata mesajını aynen yazın.

## Kod katkısı

1. Depoyu çatallayın (fork) ve yeni bir dal açın.
2. `npx serve .` ile sayfayı açıp değişikliğinizi tarayıcıda deneyin.
3. `npm test` ile testleri çalıştırın (Node 20+).
4. Önbelleğe alınan bir dosyayı değiştirdiyseniz `sw.js` içindeki `VERSION` değerini artırın.
5. Pull request açın ve neyi neden değiştirdiğinizi kısaca anlatın.

## İlkeler

- **Hiçbir veri sayfadan dışarı çıkmaz.** Dış adrese istek yapan, analitik veya izleme ekleyen değişiklikler kabul edilmez.
- **Derleme adımı yok.** Düz JavaScript modülleri; yeni bir çalışma zamanı bağımlılığı eklemeden önce bir konu (issue) açın.
- Kullanıcıya görünen metinler `js/i18n.js` içinde, Türkçe ve İngilizce; kod, yorumlar ve commit mesajları İngilizce.
- Örnek faturalarda yalnızca hayali veriler kullanılır.

## Lisans

Proje [PolyForm Noncommercial 1.0.0](LICENSE) lisanslıdır. Pull request göndererek katkınızın bu lisansla yayınlanmasını ve proje sahibinin katkınızı da kapsayan ticari lisanslar verebilmesini kabul etmiş olursunuz.
