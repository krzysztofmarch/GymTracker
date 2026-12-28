GYM TRACKER – instrukcja uruchomienia

W paczce znajdują się:
- index.html – aplikacja
- manifest.webmanifest – ustawienia instalacji na ekranie iPhone'a
- sw.js – pamięć podręczna do działania offline

WAŻNE:
Aplikacja przechowuje dane w localStorage przeglądarki. Dane pozostają na tym urządzeniu i w tym profilu Safari. Nie czyść danych witryny bez wcześniejszego eksportu kopii.

JAK DODAĆ NA IPHONE:
1. Umieść zawartość paczki na hostingu HTTPS (np. prywatna strona GitHub Pages).
2. Otwórz otrzymany adres w Safari na iPhonie.
3. Naciśnij Udostępnij → Dodaj do ekranu początkowego.
4. Uruchom ikonę Gym Tracker. Po pierwszym otwarciu aplikacja może działać offline.

Nie otwieraj samego pliku index.html jako pliku lokalnego, jeśli zależy Ci na instalacji PWA i trybie offline – service worker wymaga HTTPS lub localhost.

DANE Z EXCELA:
Przeniesiono nazwy ćwiczeń z arkuszy Trening A, B, C, D. Plik Excel zawierał puste pola wyników, więc aplikacja startuje z pustą historią. Trening A: 6 ćwiczeń, B: 7, C: 7, D: 7. PLANK zapisuje czas w sekundach.

Funkcje:
- zapis treningu: jeden ciężar + liczba powtórzeń na ćwiczenie
- PLANK: czas w sekundach
- automatyczne podpowiadanie ostatniego wyniku przy kolejnym treningu
- historia treningów
- pomiary wagi ciała
- stoper 60/90/120 sekund
- eksport i import kopii JSON
