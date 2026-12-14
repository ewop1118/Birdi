/* Lucky City · cards.js
   Playing cards shared by Blackjack and Video Poker: deck building and card rendering. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});

  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const SUITS = ["s", "h", "d", "c"];
  // U+FE0E forces the text (not emoji) presentation of suit symbols
  const SUIT_CHAR = { s: "♠︎", h: "♥︎", d: "♦︎", c: "♣︎" };
  const SUIT_NAME = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
  const RANK_NAME = { J: "Jack", Q: "Queen", K: "King", A: "Ace" };

  const Cards = (LC.Cards = {
    RANKS, SUITS, SUIT_CHAR,
    /** A card is a compact string: rank + suit, e.g. "10h", "As". */
    make: (rank, suit) => rank + suit,
    rank: (c) => c.slice(0, -1),
    suit: (c) => c.slice(-1),
    /** 2..14 (Ace high) */
    rankValue: (c) => RANKS.indexOf(c.slice(0, -1)) + 2,
    isRed: (c) => c.slice(-1) === "h" || c.slice(-1) === "d",
    label: (c) => (RANK_NAME[c.slice(0, -1)] || c.slice(0, -1)) + " of " + SUIT_NAME[c.slice(-1)],

    deck(n, rnd) {
      const d = [];
      for (let k = 0; k < (n || 1); k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s);
      return LC.util.shuffle(d, rnd);
    },

    /** Build a card element. faceUp=false shows the back. */
    el(card, faceUp, extraCls) {
      const wrap = document.createElement("div");
      wrap.className = "card" + (faceUp === false ? "" : " up") + (extraCls ? " " + extraCls : "");
      wrap.innerHTML = '<div class="card-inner"><div class="card-face card-front"></div><div class="card-face card-back"><span></span></div></div>';
      if (card) Cards.paint(wrap, card);
      return wrap;
    },
    paint(wrap, card) {
      const r = Cards.rank(card), s = Cards.suit(card);
      wrap.classList.toggle("red", Cards.isRed(card));
      wrap.dataset.card = card;
      const face = wrap.querySelector(".card-front");
      const court = r === "J" || r === "Q" || r === "K";
      face.innerHTML =
        '<span class="c-corner tl"><b>' + r + "</b><i>" + SUIT_CHAR[s] + "</i></span>" +
        '<span class="c-center' + (court ? " court" : "") + '">' + (court ? '<span class="court-r">' + r + "</span>" : "") + SUIT_CHAR[s] + "</span>" +
        '<span class="c-corner br"><b>' + r + "</b><i>" + SUIT_CHAR[s] + "</i></span>";
      if (wrap.classList.contains("up")) wrap.setAttribute("aria-label", Cards.label(card));
    },
    flipUp(wrap) { wrap.classList.add("up"); if (wrap.dataset.card) wrap.setAttribute("aria-label", Cards.label(wrap.dataset.card)); },
  });

  if (typeof module !== "undefined" && module.exports) module.exports = Cards;
})(typeof window !== "undefined" ? window : globalThis);
