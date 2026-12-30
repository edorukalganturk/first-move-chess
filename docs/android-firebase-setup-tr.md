# ChessMahal Android Google girişi — kalan kurulum

APK 1.2.0 çevrimdışı dersler için kurulabilir. Telefonda Google girişini ve hesaplar arası ilerleme eşitlemesini doğrulamak için aşağıdaki kayıt tamamlanmalıdır. Yeni Firebase projesi açmayın; web ile aynı proje kullanılacak.

1. [Mevcut Firebase projesinin ayarlarını açın](https://console.firebase.google.com/project/chessmahal-ff8ba/settings/general).
2. **Your apps → Add app → Android** seçin. Android uygulaması zaten kayıtlıysa onu açın ve sertifika adımına geçin.
3. **Android package name:** `com.chessmahal.app`
4. İsterseniz uygulama adı olarak **ChessMahal Android** yazın.
5. **Debug signing certificate SHA-1** alanına aşağıdaki değeri yapıştırın. Konsoldaki alan adı “Debug” olsa da bu değer arkadaşlara dağıttığımız imzalı APK'nın sertifikasıdır.

```text
3B:67:87:B5:20:AF:7A:3D:43:F4:EA:45:64:64:ED:D4:01:A1:F3:DE
```

6. **Register app** ile kaydedin. Kayıtlı uygulamada ise **Add fingerprint → Save** kullanın. SHA-256 da istenirse:

```text
8B:5C:93:83:23:34:8D:66:62:56:91:5F:78:11:76:4E:E9:EF:2F:4B:54:D2:A1:8B:3A:B3:D6:74:22:B1:55:6F
```

7. `google-services.json` indirme ve Gradle SDK yönergeleri bu paket için zorunlu değildir: Android Credential Manager hesabı seçer, mevcut Firebase JS SDK aynı web hesabına giriş yapar. Konsolda sonraki adımları tamamlayıp ana ekrana dönebilirsiniz. Özel anahtar veya servis hesabı dosyası paylaşmayın.
8. **Authentication → Sign-in method → Google** açık kalmalı. Web için mevcut Google sağlayıcısını değiştirmeyin.

## Telefon kontrolü

- APK'yı mevcut sürümün üzerine güncelleyin. Yerel ilerlemeyi korumak için önce uygulamayı kaldırmayın.
- İnternet açıkken Google ile giriş yapın; aynı web hesabının açılışını ve kaldığı hamleyi karşılaştırın.
- Telefonda bir hamle ilerleyin; eşitleme tamamlandıktan sonra webde aynı hesabı açıp kontrol edin.
- Uçak modunda önceden erişilebilir bir dersi açın; hamleyi ilerletip uygulamayı yeniden açarak kaydı kontrol edin. Yeni varyant satın alma, lig ve sefer sunucusu çevrimdışı çalışmaz.

Bu adımlar tamamlanmadan gerçek Android Google girişi doğrulanmış sayılmaz. Play Store dağıtımında ayrıca Play App Signing sertifikasının SHA-1 değeri Firebase'e eklenmelidir; buradaki değer doğrudan dağıtılan APK içindir.
