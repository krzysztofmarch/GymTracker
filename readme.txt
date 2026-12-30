# 🏋️ Gym Tracker (PWA • PL / EN)

Lekka, szybka aplikacja webowa (Progressive Web App) do planowania i śledzenia treningów siłowych, stworzona z myślą o wygodnym użytkowaniu na smartfonie (iOS / Android) oraz komputerze — zarówno online z synchronizacją w chmurze, jak i w pełni offline na siłowni.

---

## ✨ Główne funkcje

### 1. Własne plany treningowe i baza 180+ ćwiczeń
* **Kreator planów:** Tworzenie dowolnej liczby planów treningowych z własnymi nazwami (np. *Push*, *Pull*, *Legs*, *FBW*) oraz domyślnym czasem przerwy między seriami (**60 s / 90 s / 120 s**).
* **Wyszukiwarka ćwiczeń po partiach:** Wbudowana baza ponad **180 ćwiczeń** (Klatka, Plecy, Barki, Nogi, Biceps, Triceps, Przedramiona, Brzuch) w języku polskim i angielskim + możliwość dopisywania własnych ćwiczeń.
* **Elastyczne tryby zapisu:** Obsługa ćwiczeń z obciążeniem (`KG` oraz `LB` z automatycznym przeliczeniem na kilogramy), ćwiczeń z masą własnego ciała (tylko powtórzenia) oraz ćwiczeń na czas (np. Plank).

### 2. Tryb treningu na żywo i stoper
* **Odhaczanie serii (`✓`) z pamięcią roboczą:** Zaliczone serie i wpisane wyniki zapisują się na bieżąco w pamięci urządzenia — wyjście z ekranu treningu nie kasuje postępu trwającej sesji.
* **Automatyczny stoper przerwy:** Odhaczenie serii uruchamia odliczanie przerwy oparte na zegarze systemowym (działa poprawnie również po zablokowaniu ekranu telefonu), zakończone sygnałem dźwiękowym, wibracją i powiadomieniem.
* **Przełącznik jednostek `KG ⇄ LB`:** Szybka zmiana jednostki dla konkretnego ćwiczenia na maszynach wyskalowanych w funtach, z automatyczną konwersją na kilogramy po zakończeniu treningu.

### 3. Lokalny Trener AI i System RPG (LVL / EXP)
* **Analizator postępów AI:** Po każdym treningu porównuje wyniki z poprzednimi sesjami, wylicza szacowany rekord **1RM (One-Rep Max)**, wykrywa stagnację (plateau) oraz kumulację zmęczenia, dopasowując wskazówki do wybranego etapu (**Okres masowy** vs **Redukcja**).
* **System poziomów (LVL & EXP):** Zamiast klasycznych wykresów aplikacja nagradza treningi punktami doświadczenia z rosnącymi progami poziomów i rangami — premiując tonaż i ciężar na masie oraz cardio i liczbę powtórzeń na redukcji.

### 4. Adaptacyjny Kalkulator Kalorii i Makroskładników
* Wylicza zapotrzebowanie **BMR**, **TDEE** oraz rozkład **Białka, Węglowodanów i Tłuszczów** dla masy i redukcji.
* Analizuje cotygodniowe wpisy wagi ciała i automatycznie proponuje korektę kaloryczności w przypadku zastoju lub zbyt szybkiej zmiany wagi.

### 5. Chmura, Offline i Dwujęzyczność
* **Synchronizacja w chmurze (Supabase):** Logowanie e-mail/hasło i automatyczny zapis danych pomiędzy telefonem a komputerem.
* **Pełne działanie Offline (Service Worker):** Aplikacja instalowana jako ikona na ekranie głównym (PWA) działa bez dostępu do internetu, a po odzyskaniu zasięgu synchronizuje wyniki.
* **Wersja dwujęzyczna:** Natychmiastowe przełączanie interfejsu oraz bazy ćwiczeń między językiem polskim i angielskim (**PL ⇄ EN**).

---

## 🛠 Technologie
* **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES6+, bez zewnętrznych frameworków)
* **Offline & PWA:** Service Worker (`sw.js`), Web App Manifest (`manifest.webmanifest`), LocalStorage
* **Backend / Cloud Sync:** Supabase (Auth + PostgreSQL z Row Level Security)

---

## 📄 Licencja i prawa autorskie
© 2026 **Krzysztof Marchewczynski**. Wszelkie prawa zastrzeżone.
