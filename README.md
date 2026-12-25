# Quran

A small installable web app for reading the Quran and listening to recitation in surah order. In Read, Save offline stores all 604 printed pages (about 74 MB) on this device. No plain-text reading mode is shown. Audio streams from MP3Quran; use Listen offline to save one reciter on this device. Your theme, selected surahs and reciter are kept on this device. No account is needed.

- Printed Quran: [Madinah Mushaf, Hafs, 1441 AH](https://qurancomplex.gov.sa/mushaf-printing), with application and website use permitted by the King Fahd Complex. Original vector archive SHA-256: `c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb`. Each page was rendered to lossless WebP with empty white margins trimmed. All printed marks remain. Pagination was checked against the [King Saud University electronic mushaf](https://quran.ksu.edu.sa/index.php?l=en) and the [QCF4 verse index](https://github.com/MohamadHajjRabee/quran-qcf4).
- Audio and surah names: [MP3Quran](https://www.mp3quran.net/eng/api). Five Hafs an Asim recitations stream directly from the provider. Alafasy, Al-Hussary, Haitham Al Dokhain and Raad Al Kurdi cover all 114 surahs; MP3Quran currently lists 91 for Hazza Al-Blushi. No recordings ship with the app. Downloads are stored on the device and can be removed under Listen.
- Arabic font: Noto Naskh Arabic, distributed under [SIL Open Font License 1.1](font-license.txt).

Serve this directory over HTTPS for installation on Android Chrome. Service workers also run on localhost for development. Do not edit the Quran source text.
