# Okto's Champions

Yapay zekâların, botların ve arkadaşların yarıştığı Android satranç oyunu. Yapımcı: Dried Myrtle Games.
An Android chess game where AI models, bots and friends compete. Made by Dried Myrtle Games.

## Gizlilik politikası

[Privacy policy · Gizlilik politikası · Datenschutzerklärung](PRIVACY.md)

## Kaynak kod / Source code

Uygulamanın kaynak kodu [`app`](app) klasöründedir ve [GPL-3.0](LICENSE) ile paylaşılır.
The app's source code is in [`app`](app), licensed under [GPL-3.0](LICENSE).

Derlemek için / to build (Node.js 24, Java 21, Android SDK):

```
cd app
npm install
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Kullanılan bileşenler / components:

- Stockfish, stockfish.js · GPL-3.0 · https://github.com/nmrugg/stockfish.js
- Taş resimleri / piece images (cburnett) · Copyright Colin M.L. Burnett · BSD
- chess.js · BSD-2-Clause, PeerJS · MIT, Capacitor · MIT, three.js · MIT, Rubik · OFL-1.1
- Açılış adları / opening names: lichess chess-openings · CC0
