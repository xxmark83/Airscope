# AeroScope

Slovenská webová aplikácia na sledovanie letovej prevádzky nad Európou. Obsahuje interaktívnu mapu, vyhľadávanie, filtre, detaily lietadiel, letiská a obľúbené lety.

## Spustenie

Potrebuješ Node.js 20 alebo novší a `curl`.

```sh
npm start
```

Otvor `http://localhost:3000`. Iný port môžeš nastaviť premennou `PORT`. Živé polohy používa server cez bezplatné API adsb.lol. Voliteľný kľúč sa nastavuje na serveri cez `ADSB_API_KEY`.

## Inštalácia a offline režim

Prehliadač môže aplikáciu nainštalovať pri prístupe cez HTTPS alebo localhost. Po prvom načítaní funguje mapa aj ukážkové lety bez internetu. Živý režim potrebuje pripojenie a bežiaci Node.js server.

Mapový podklad pochádza z [Natural Earth](https://www.naturalearthdata.com/). Živé polohy poskytuje [adsb.lol](https://www.adsb.lol/) pod licenciou [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Licencia písma je v [public/OFL.txt](public/OFL.txt).
