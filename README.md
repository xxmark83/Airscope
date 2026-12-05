# AeroScope

Slovenská webová aplikácia na sledovanie letovej prevádzky nad Európou. Obsahuje interaktívnu mapu, vyhľadávanie, filtre, detaily lietadiel, letiská a obľúbené lety.

## Plánované lety

V časti **Plánované lety** zadaj číslo letu a miestny dátum odletu. Na skutočné výsledky nastav v prostredí servera tajnú premennú `AERODATABOX_API_KEY` pre priamy prístup alebo `AERODATABOX_RAPIDAPI_KEY` pre predplatné cez RapidAPI. Zdroj aj plán musia povoľovať vyhľadávanie podľa dátumu. Ukážka UX9164 používa ilustračné časy a typ lietadla.

## Moje okolie

Ak v prehliadači povolíš polohu, AeroScope po otvorení načíta živé lietadlá a zoradí ich podľa vzdialenosti. V paneli **Moje okolie** si môžeš zvoliť dosah 25, 50 alebo 120 km. Appka si výber zapamätá. Približnú oblasť si môžeš zobraziť aj tlačidlom **Moje okolie**. Automatické načítanie sa dá vypnúť v nastaveniach. Presná poloha sa neukladá a požiadavka na dáta používa zaokrúhlené súradnice.

## Sledovanie lietadla

V detaile letu vyber **Sledovať lietadlo**. Mapa sa centruje na lietadlo a grafy výšky a rýchlosti pribúdajú s každou novou polohou. Pri výpadku signálu sa zobrazí posledná známa poloha. Živé údaje sa obnovujú približne každé tri minúty. Sledovanie sa dá vyskúšať aj v demo režime.

## Letiskový radar

V časti **Letiská** vyber letisko a otvor **Živá prevádzka v okolí** alebo spusti ukážku radaru. Dosah sa dá meniť od 10 do 100 km. Filtre používajú pozemný stav a vertikálnu rýchlosť hlásenú v ADS-B. Letiská si môžeš pripnúť v prehliadači. Časy príletov, odletov, meškania a brány vyžadujú samostatný zdroj letiskových údajov.

## Spustenie

Potrebuješ Node.js 20 alebo novší a `curl`.

```sh
npm start
```

Otvor `http://localhost:3000`. Iný port môžeš nastaviť premennou `PORT`. Živé polohy používa server cez bezplatné API adsb.lol. Voliteľný kľúč sa nastavuje na serveri cez `ADSB_API_KEY`.

## Inštalácia a offline režim

Prehliadač môže aplikáciu nainštalovať pri prístupe cez HTTPS alebo localhost. Po prvom načítaní funguje mapa aj ukážkové lety bez internetu. Živý režim potrebuje pripojenie a bežiaci Node.js server.

Mapový podklad pochádza z [Natural Earth](https://www.naturalearthdata.com/). Živé polohy poskytuje [adsb.lol](https://www.adsb.lol/) pod licenciou [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Licencia písma je v [public/OFL.txt](public/OFL.txt).
