# ChessMahal hesap e-postaları

Google girişi korunur. E-postanın doğrulanmış olması Firebase ID tokenındaki
`email_verified` alanından kontrol edilir. Doğrulanmamış hesap saray kapısını açamaz
ve ekonomi API'sine erişemez. Bu, VIP veya resmî satranç unvanı değildir.

## Şu an çalışan bölüm

- Hesap panelinde Doğrulanmış ChessMahal hesabı işareti.
- Google'ın doğruladığı e-postada ikinci bir doğrulama gerekmez.
- Doğrulanmamış adreste Firebase doğrulama e-postası ve yeniden kontrol düğmesi.
- Beş dilde hoş geldin e-postası şablonu ve kişi başına gönderim kaydı.

## Hoş geldin gönderimi için kalan kurulum

Henüz alan adı ve gönderim servisi yok; gerçek gönderim kapalıdır. Oyuncuya
"gönderildi" mesajı gösterilmez. Mevcut chatgpt.site adresinin DNS kayıtlarını
yönetemediğimiz için bu adres Resend gönderen alan adı olarak kullanılamaz.

1. Size ait bir alan adı belirleyin. Uygulamanın adresini değiştirmeniz gerekmez;
   e-posta alan adı ayrı olabilir. Satın alma kullanıcı tarafından yapılır.
2. [Resend](https://resend.com) hesabını açın; Domains bölümüne alan adını ekleyin.
   Hesap oluşturma ve hizmet şartlarını kabul etme kullanıcı tarafından yapılır.
3. Resend'in verdiği DNS kayıtlarını alan adınızın DNS paneline ekleyin ve
   Verified durumunu kontrol edin. Örnek gönderici: `ChessMahal <hello@alanadiniz>`.
4. Gönderim yetkili API anahtarını üretin. Anahtarı sohbete yazmayın, Git'e veya
   VITE değişkenlerine koymayın. Sites üretim ortamına gizli değer olarak
   `RESEND_API_KEY`, göndereni `WELCOME_EMAIL_FROM` adıyla tanımlayın.
5. Gerçek bir deneme hesabıyla giriş yapın. Gelen kutusu/spam kontrolü yapın;
   ikinci girişte aynı hoş geldin e-postasının tekrar gönderilmediğini doğrulayın.

Mesaj, doğrulanmış kullanıcının sonraki girişinde kendi e-posta adresine gönderilir.
Alıcı adresi istemciden alınmaz. Gönderilen kayıt yeniden gönderilmez. Belirsiz
gönderimler sağlayıcının 24 saatlik tekilleştirme penceresi dışındaysa otomatik
tekrar denenmez; inceleme gerekir. Otomatik toplu pazarlama e-postası yoktur.

Kaynaklar: [Firebase kullanıcı yönetimi](https://firebase.google.com/docs/auth/web/manage-users),
[Resend alan adı doğrulaması](https://resend.com/docs/dashboard/domains/introduction),
[Resend tekrar gönderim koruması](https://resend.com/docs/dashboard/emails/idempotency-keys).
