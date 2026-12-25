# Quran

A small installable web app for reading the Quran and listening to recitation in surah order. Reading works offline after the app finishes its first online setup. Audio streams from MP3Quran; use Listen offline to save one reciter on this device. Your theme, selected surahs and reciter are kept on this device. No account is needed.

- Quran text: [Tanzil Project](https://tanzil.net/), Uthmani v1.1. The original UTF-8 text and its full [verbatim-copy notice](quran-uthmani.txt) are included. See the [Tanzil text license](https://tanzil.net/docs/text_license).
- Audio and surah names: [MP3Quran](https://www.mp3quran.net/eng/api). Five Hafs an Asim recitations stream directly from the provider. Alafasy, Al-Hussary, Haitham Al Dokhain and Raad Al Kurdi cover all 114 surahs; MP3Quran currently lists 91 for Hazza Al-Blushi. No recordings ship with the app. Downloads are stored on the device and can be removed under Listen.
- Arabic font: Noto Naskh Arabic, distributed under [SIL Open Font License 1.1](font-license.txt).

Serve this directory over HTTPS for installation on Android Chrome. Service workers also run on localhost for development. Do not edit the Quran source text.
