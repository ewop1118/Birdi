/* Lucky City · learn.js
   Learn to Trade: short interactive lessons with quizzes, and a practice account that trades
   the live LCX prices with pretend money. Practice money can never move to the wallet;
   lessons reward XP and achievements only. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const ic = (n) => LC.UI.icon(n);
  const fmt = (n) => U.fmt(Math.round(n));

  LC.Storage.addSection({
    key: "learn",
    def: () => ({ done: {}, firstTry: {} }),
    validate(raw) {
      const out = { done: {}, firstTry: {} };
      if (raw && raw.done && typeof raw.done === "object") for (const k in raw.done) if (/^[a-z0-9-]{1,30}$/.test(k) && isFinite(raw.done[k])) out.done[k] = raw.done[k];
      if (raw && raw.firstTry && typeof raw.firstTry === "object") for (const k in raw.firstTry) if (/^[a-z0-9-]{1,30}$/.test(k)) out.firstTry[k] = Math.max(0, Math.min(5, Math.round(Number(raw.firstTry[k]) || 0)));
      return out;
    },
  });

  /* ---------- Small helpers for widgets ---------- */
  function gauss(rnd) { let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function path(seed, n, start, drift, vol) {
    const rnd = U.seeded(seed), out = [start];
    for (let i = 1; i < n; i++) out.push(Math.max(1, out[i - 1] * Math.exp(drift + vol * gauss(rnd))));
    return out;
  }
  const pts = (arr, lab) => arr.map((v, i) => ({ x: (lab || "Day ") + (i + 1), v }));
  function slider(label, min, max, step, value, suffix) {
    return '<label class="lw-slider"><span>' + label + ' <b data-sv>' + value + (suffix || "") + '</b></span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '"></label>';
  }
  function bindSlider(host, i, fn, suffix, fmtFn) {
    const lab = U.$$(".lw-slider", host)[i], inp = U.$("input", lab), out = U.$("[data-sv]", lab);
    const upd = () => { const v = Number(inp.value); out.textContent = fmtFn ? fmtFn(v) : v + (suffix || ""); fn(v); };
    inp.addEventListener("input", upd);
    return upd;
  }

  /* ---------- Lessons ---------- */
  const LESSONS = [
    {
      id: "what-stocks", title: "What is a stock?", mins: 3,
      body: "<p>A <b>stock</b> (or share) is a small piece of a company. When a company wants money to grow, it can split itself into millions of shares and sell them. Whoever buys a share owns a tiny slice of the business.</p><p>The <b>price</b> of a share is simply what buyers are willing to pay and sellers are willing to accept <i>right now</i>. If more people want to buy than sell, the price climbs. If more want to sell, it falls.</p>",
      widget(host) {
        host.innerHTML = '<p class="lw-q">Pretend <b>Lucky Lemonade</b> trades at <b>$50</b>. A heatwave is coming. What happens to demand?</p><div class="lw-choices"><button type="button" class="btn btn-ghost" data-c="up">More people want to buy</button><button type="button" class="btn btn-ghost" data-c="down">More people want to sell</button><button type="button" class="btn btn-ghost" data-c="same">Nothing changes</button></div><div data-chart></div><p class="lw-out" data-out></p>';
        const ch = LC.Chart.line(U.$("[data-chart]", host), pts(path(3, 12, 50, 0, 0.01)), { height: 170 });
        U.$(".lw-choices", host).addEventListener("click", (e) => {
          const b = e.target.closest("[data-c]"); if (!b) return;
          const drift = { up: 0.025, down: -0.025, same: 0 }[b.dataset.c];
          const p = path(3, 12, 50, 0, 0.01).concat(path(4, 12, 1, drift, 0.012).map((x, i, a) => x * (50 / a[0]) * Math.exp(0)).slice(1));
          ch.update(pts(p));
          const end = p[p.length - 1];
          U.$("[data-out]", host).innerHTML = b.dataset.c === "up" ? "Right: a heatwave means more lemonade sales, so more investors want the shares. With more buyers than sellers the price rose to <b>" + U.fmtCents(end) + "</b>." : b.dataset.c === "down" ? "If investors <i>expected</i> bad news they'd sell, and the price would drop, here to <b>" + U.fmtCents(end) + "</b>. But a heatwave is good news for lemonade!" : "If nobody changes their mind, the price just wobbles. News that matters to the business usually changes demand.";
        });
      },
      quiz: [
        { q: "Owning one share of a company means…", o: ["You own a small piece of that company", "You lent the company money", "You work for the company"], a: 0, why: "A share is a slice of ownership. (Lending money to a company is a bond, a different thing.)" },
        { q: "More buyers than sellers usually makes the price…", o: ["Go up", "Go down", "Stay exactly the same"], a: 0, why: "When demand beats supply, buyers have to offer more to get shares." },
      ],
    },
    {
      id: "own-share", title: "Owning a share", mins: 3,
      body: "<p>Imagine a pizza shop split into <b>1,000 shares</b>. Own 10 of them and you own <b>1%</b> of the shop. If the shop makes $100,000 profit in a year, 1% of that profit belongs to you on paper.</p><p>Companies may pay some profit out as <b>dividends</b>, or keep it to grow (which can make each share worth more later).</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-pizza"><svg viewBox="0 0 120 120" data-pie></svg><div>' + slider("Shares you own (of 1,000)", 0, 1000, 10, 100) + slider("Yearly profit", 20000, 400000, 10000, 100000, "") + '<p class="lw-out" data-out></p></div></div>';
        let sh = 100, prof = 100000;
        const draw = () => {
          const f = sh / 1000, a = f * Math.PI * 2, x = 60 + 50 * Math.sin(a), y = 60 - 50 * Math.cos(a);
          U.$("[data-pie]", host).innerHTML = '<circle cx="60" cy="60" r="50" fill="#e0a24a"/><circle cx="60" cy="60" r="44" fill="#f2c86b"/>' + (f >= 0.999 ? '<circle cx="60" cy="60" r="50" fill="#d4af37"/>' : f > 0 ? '<path d="M60 60 L60 10 A50 50 0 ' + (f > 0.5 ? 1 : 0) + ' 1 ' + x.toFixed(2) + " " + y.toFixed(2) + ' Z" fill="#d4af37" stroke="#1a1406" stroke-width="1.5"/>' : "") + '<circle cx="45" cy="45" r="5" fill="#c0392b"/><circle cx="75" cy="70" r="5" fill="#c0392b"/><circle cx="55" cy="80" r="4" fill="#c0392b"/>';
          U.$("[data-out]", host).innerHTML = "You own <b>" + (f * 100).toFixed(1) + "%</b> of the shop. Your slice of this year's profit: <b>" + fmt(prof * f) + "</b>.";
        };
        bindSlider(host, 0, (v) => { sh = v; draw(); });
        bindSlider(host, 1, (v) => { prof = v; draw(); }, "", fmt);
        draw();
      },
      quiz: [
        { q: "A company has 1,000 shares. You own 50. What percent do you own?", o: ["5%", "50%", "0.5%"], a: 0, why: "50 ÷ 1,000 = 0.05 = 5%." },
        { q: "A dividend is…", o: ["Profit a company pays out to shareholders", "A fee for buying shares", "A type of loan"], a: 0, why: "Dividends share some of the profit with the owners: the shareholders." },
      ],
    },
    {
      id: "supply-demand", title: "Supply and demand", mins: 3,
      body: "<p>Every trade has a buyer and a seller. The price settles where they agree. When many people want to <b>buy</b> (high demand) and few want to <b>sell</b> (low supply), the price rises until enough sellers appear. The reverse pushes the price down.</p>",
      widget(host) {
        host.innerHTML = slider("Buyers", 0, 100, 1, 50) + slider("Sellers", 0, 100, 1, 50) + '<div class="lw-big" data-px>$50.00</div><p class="lw-out" data-out></p>';
        let b = 50, s = 50;
        const draw = () => {
          const px = 50 * Math.pow((b + 5) / (s + 5), 0.6);
          U.$("[data-px]", host).textContent = U.fmtCents(px);
          U.$("[data-px]", host).className = "lw-big " + (px > 50.01 ? "up" : px < 49.99 ? "down" : "");
          U.$("[data-out]", host).textContent = b > s ? "More buyers than sellers: buyers bid higher to get shares." : s > b ? "More sellers than buyers: sellers accept lower prices to get out." : "Balanced: the price stays near $50.";
        };
        bindSlider(host, 0, (v) => { b = v; draw(); });
        bindSlider(host, 1, (v) => { s = v; draw(); });
        draw();
      },
      quiz: [
        { q: "A company announces amazing news. What usually happens first?", o: ["Demand jumps and the price rises", "Supply jumps and the price falls", "Nothing until the next day"], a: 0, why: "Good news makes more people want the shares, pushing the price up quickly." },
        { q: "Lots of shareholders want to sell at once. The price likely…", o: ["Falls", "Rises", "Freezes"], a: 0, why: "Many sellers and few buyers push the price down." },
      ],
    },
    {
      id: "market-cap", title: "Market capitalization", mins: 3,
      body: "<p><b>Market cap</b> is what the whole company is worth to the market: <b>share price × number of shares</b>. A $10 stock isn't \"cheaper\" than a $500 stock in any useful sense: what matters is the company's total value and how it grows.</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-two"><div><b>Company A</b>' + slider("Price", 1, 500, 1, 20, "") + slider("Shares (millions)", 10, 5000, 10, 3000, "M") + '</div><div><b>Company B</b>' + slider("Price", 1, 500, 1, 400, "") + slider("Shares (millions)", 10, 5000, 10, 100, "M") + '</div></div><p class="lw-out" data-out></p>';
        const v = [20, 3000, 400, 100];
        const draw = () => {
          const a = v[0] * v[1] * 1e6, b = v[2] * v[3] * 1e6, f = (n) => (n >= 1e9 ? "$" + (n / 1e9).toFixed(1) + " billion" : "$" + (n / 1e6).toFixed(0) + " million");
          U.$("[data-out]", host).innerHTML = "Company A is worth <b>" + f(a) + "</b>, Company B <b>" + f(b) + "</b>. " + (a > b ? "The one with the lower share price is the bigger company!" : a < b ? "Company B is bigger." : "They're the same size.");
        };
        [0, 1, 2, 3].forEach((i) => bindSlider(host, i, (x) => { v[i] = x; draw(); }, i % 2 ? "M" : "", i % 2 ? (x) => U.num(x) + "M" : (x) => "$" + x));
        draw();
      },
      quiz: [
        { q: "Market cap equals…", o: ["Share price × number of shares", "Yearly profit × 10", "The price of one share"], a: 0, why: "It's the value of every share added together." },
        { q: "Stock X costs $5, stock Y costs $300. Which company is bigger?", o: ["You can't tell without the number of shares", "X", "Y"], a: 0, why: "Price alone doesn't tell you the company's size." },
      ],
    },
    {
      id: "bull-bear", title: "Bull and bear markets", mins: 3,
      body: "<p>A <b>bull market</b> is a long stretch when prices mostly rise and investors feel confident. A <b>bear market</b> is a stretch of falling prices (often 20% or more from the top) and worry. Neither lasts forever.</p><p>The LCX header always shows the current market mood.</p>",
      widget(host) {
        host.innerHTML = '<p class="lw-q">Which chart shows a bear market?</p><div class="lw-two"><div><b>Chart 1</b><div data-a></div><button type="button" class="btn btn-ghost" data-c="1">This one</button></div><div><b>Chart 2</b><div data-b></div><button type="button" class="btn btn-ghost" data-c="2">This one</button></div></div><p class="lw-out" data-out></p>';
        LC.Chart.line(U.$("[data-a]", host), pts(path(11, 60, 100, 0.006, 0.012)), { height: 140, fmt: (v) => v.toFixed(0) });
        LC.Chart.line(U.$("[data-b]", host), pts(path(12, 60, 100, -0.007, 0.014)), { height: 140, fmt: (v) => v.toFixed(0) });
        host.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; U.$("[data-out]", host).innerHTML = b.dataset.c === "2" ? "Yes: chart 2 falls steadily. That's a bear market." : "Chart 1 keeps climbing: that's a bull market. Look for the one that trends down."; });
      },
      quiz: [
        { q: "A bull market means prices are mostly…", o: ["Rising", "Falling", "Not moving"], a: 0, why: "Bulls charge forward: prices trend up." },
        { q: "During a bear market, a long-term investor should remember…", o: ["Bear markets have always ended eventually", "Prices can only go down from here", "Stocks are worthless"], a: 0, why: "Markets move in cycles; panicking and selling at the bottom locks in losses." },
      ],
    },
    {
      id: "diversification", title: "Diversification", mins: 4,
      body: "<p>Don't put all your eggs in one basket. <b>Diversifying</b> means spreading money across different companies and industries, so one bad event can't wipe you out.</p>",
      widget(host) {
        const IND = [["Tech", 0.18, -0.12], ["Energy & EVs", -0.35, 0.25], ["Food & drink", 0.04, 0.03], ["Media & games", 0.12, -0.2], ["Consumer", -0.05, 0.08]];
        host.innerHTML = '<p class="lw-q">You have <b>$10,000</b>. Split it across five industries, then see what two different news events do.</p>' + IND.map((x) => slider(x[0], 0, 100, 5, 20, "%")).join("") + '<p class="lw-sum" data-sum></p><div class="lw-choices"><button type="button" class="btn btn-ghost" data-e="1">Event: EV battery recall</button><button type="button" class="btn btn-ghost" data-e="2">Event: streaming slump</button></div><p class="lw-out" data-out></p>';
        const w = [20, 20, 20, 20, 20];
        const sum = () => { const t = w.reduce((a, b) => a + b, 0); U.$("[data-sum]", host).innerHTML = "Allocated: <b>" + t + "%</b>" + (t !== 100 ? " (it's scaled to 100% when you test)" : ""); };
        IND.forEach((_, i) => bindSlider(host, i, (v) => { w[i] = v; sum(); }, "%"));
        sum();
        host.addEventListener("click", (e) => {
          const b = e.target.closest("[data-e]"); if (!b) return;
          const t = w.reduce((a, c) => a + c, 0) || 1, col = b.dataset.e === "1" ? 1 : 2;
          const res = IND.map((x, i) => (10000 * w[i]) / t * (1 + x[col])).reduce((a, c) => a + c, 0);
          const worst = Math.min(...IND.map((x) => 10000 * (1 + x[col])));
          const best = Math.max(...IND.map((x) => 10000 * (1 + x[col])));
          U.$("[data-out]", host).innerHTML = "Your mix is now worth <b class='" + (res >= 10000 ? "up" : "down") + "'>" + fmt(res) + "</b>. All-in on the worst-hit industry: <b class='down'>" + fmt(worst) + "</b>. All-in on the best: <b class='up'>" + fmt(best) + "</b>. Spreading out gives up the best case to avoid the worst.";
        });
      },
      quiz: [
        { q: "Why diversify?", o: ["So one bad event can't sink your whole portfolio", "To guarantee profits", "Because it costs less"], a: 0, why: "Diversifying lowers risk; nothing guarantees profit." },
        { q: "Which portfolio is most diversified?", o: ["5 companies in 5 different industries", "5 electric-car companies", "1 very big company"], a: 0, why: "Different industries react differently to the same news." },
      ],
    },
    {
      id: "volatility", title: "Volatility", mins: 3,
      body: "<p><b>Volatility</b> is how much and how fast a price swings. A volatile stock can jump 5% in a day and drop 7% the next. Calm stocks move a little at a time. On every LCX company page, look for the <b>Volatility</b> rating.</p>",
      widget(host) {
        const a = path(21, 60, 100, 0.001, 0.035), b = path(22, 60, 100, 0.001, 0.007), flip = U.random() < 0.5;
        host.innerHTML = '<p class="lw-q">Which stock is more volatile?</p><div class="lw-two"><div><b>Stock 1</b><div data-a></div><button type="button" class="btn btn-ghost" data-c="1">More volatile</button></div><div><b>Stock 2</b><div data-b></div><button type="button" class="btn btn-ghost" data-c="2">More volatile</button></div></div><p class="lw-out" data-out></p>';
        LC.Chart.line(U.$("[data-a]", host), pts(flip ? a : b), { height: 140, fmt: (v) => v.toFixed(0) });
        LC.Chart.line(U.$("[data-b]", host), pts(flip ? b : a), { height: 140, fmt: (v) => v.toFixed(0) });
        const right = flip ? "1" : "2";
        host.addEventListener("click", (e) => { const c = e.target.closest("[data-c]"); if (!c) return; U.$("[data-out]", host).innerHTML = c.dataset.c === right ? "Correct: big zig-zags mean high volatility. It could win big, or lose big, quickly." : "Look again at the y-axis numbers: the other chart swings much further from day to day."; });
      },
      quiz: [
        { q: "On the LCX, which company is rated the most volatile?", o: ["VOLTARA (electric vehicles)", "COCA NOVA (beverages)", "McBITE (restaurants)"], a: 0, why: "VOLTARA's rating is Very high; drinks and burgers are calm businesses." },
        { q: "High volatility means…", o: ["Bigger, faster swings up and down", "The stock always goes up", "The company is bankrupt"], a: 0, why: "Volatility measures movement, not direction." },
      ],
    },
    {
      id: "risk-reward", title: "Risk vs reward", mins: 4,
      body: "<p>Higher possible rewards usually come with higher risk. A safe choice grows slowly but rarely loses; a risky one might double or halve. Let's compare by simulating many years.</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-choices"><button type="button" class="btn btn-gold" data-run>Simulate 20 investors for 5 years</button></div><div class="lw-two"><div><b>Safe fund</b><small> about 5% a year, small swings</small><div data-a class="lw-dots"></div></div><div><b>Risky startup</b><small> about 12% a year, huge swings</small><div data-b class="lw-dots"></div></div></div><p class="lw-out" data-out></p>';
        const run = () => {
          const sim = (mu, vol) => Array.from({ length: 20 }, () => { let v = 10000; for (let y = 0; y < 5; y++) v *= Math.exp(mu - (vol * vol) / 2 + vol * gauss(U.random)); return v; });
          const a = sim(0.05, 0.06), b = sim(0.12, 0.55);
          const dots = (arr) => arr.sort((x, y) => x - y).map((v) => '<i class="' + (v >= 10000 ? "up" : "down") + '" title="' + fmt(v) + '"><span>' + U.fmtShort(v) + "</span></i>").join("");
          U.$("[data-a]", host).innerHTML = dots(a); U.$("[data-b]", host).innerHTML = dots(b);
          const lost = (arr) => arr.filter((v) => v < 10000).length;
          U.$("[data-out]", host).innerHTML = "Each investor started with $10,000. Safe fund: <b>" + lost(a) + "/20</b> lost money, best " + fmt(Math.max(...a)) + ". Risky startup: <b>" + lost(b) + "/20</b> lost money, best " + fmt(Math.max(...b)) + ", worst " + fmt(Math.min(...b)) + ". Run it again: the risky results change a lot.";
        };
        U.$("[data-run]", host).addEventListener("click", run);
        run();
      },
      quiz: [
        { q: "An investment promising very high returns with no risk is…", o: ["Too good to be true", "A great deal", "Normal"], a: 0, why: "Higher reward almost always means higher risk." },
        { q: "Money you'll need next month is best kept…", o: ["Somewhere safe, not in risky stocks", "In the most volatile stock", "In a single startup"], a: 0, why: "Risky investments can be down exactly when you need the money." },
      ],
    },
    {
      id: "long-short", title: "Long-term vs short-term", mins: 3,
      body: "<p>Day to day, prices are noisy and hard to predict. Over years, they tend to follow how the business actually grows. Here's one real LCX stock (simulated, of course) over a week and over its full history.</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-two"><div><b>Last week</b><div data-a></div></div><div><b>Full history</b><div data-b></div></div></div><p class="lw-out">Same company, two very different stories. Short-term moves look like a coin toss; the long-term line shows the trend.</p>';
        const id = "MBLC";
        LC.Chart.line(U.$("[data-a]", host), LC.Market.series(id, "1W"), { height: 150 });
        LC.Chart.line(U.$("[data-b]", host), LC.Market.series(id, "ALL"), { height: 150 });
      },
      quiz: [
        { q: "Short-term price moves are mostly…", o: ["Noise that's hard to predict", "Perfectly predictable", "Always upward"], a: 0, why: "Day-to-day moves are driven by news and mood." },
        { q: "A long-term investor mainly cares about…", o: ["How the business grows over years", "Every hourly price tick", "Today's headline"], a: 0, why: "Over long periods, business growth matters most." },
      ],
    },
    {
      id: "orders", title: "Market vs limit orders", mins: 4,
      body: "<p>A <b>market order</b> buys or sells right now at the current price. A <b>limit order</b> sets the price you're willing to accept: a buy limit only fills if the price drops to your limit or lower; a sell limit only fills at your limit or higher. Limit orders give you control, but may never fill.</p>",
      widget(host) {
        const p = path(31, 30, 50, -0.002, 0.02);
        host.innerHTML = '<p class="lw-q">The stock is at <b>$50</b>. Set a buy limit, then play the next 30 days.</p>' + slider("Buy limit price", 40, 52, 0.5, 47) + '<div class="lw-choices"><button type="button" class="btn btn-gold" data-run>Play 30 days</button></div><div data-chart></div><p class="lw-out" data-out></p>';
        let lim = 47;
        const ch = LC.Chart.line(U.$("[data-chart]", host), pts(p.slice(0, 1).concat(p.slice(0, 1))), { height: 170, ref: { v: lim, label: "Your limit" } });
        bindSlider(host, 0, (v) => { lim = v; ch.update(pts([50, 50]), { ref: { v, label: "Your limit $" + v } }); }, "", (v) => "$" + v.toFixed(2));
        U.$("[data-run]", host).addEventListener("click", () => {
          ch.update(pts(p), { ref: { v: lim, label: "Your limit $" + lim } });
          const hit = p.findIndex((v) => v <= lim);
          U.$("[data-out]", host).innerHTML = hit >= 0 ? "Filled on day " + (hit + 1) + " at about <b>" + U.fmtCents(Math.min(lim, p[hit])) + "</b>, cheaper than the $50 market price." : "The price never fell to " + U.fmtCents(lim) + ", so your order <b>never filled</b>. A market order would have bought at $50 straight away.";
        });
      },
      quiz: [
        { q: "You want shares immediately, whatever the exact price. Use…", o: ["A market order", "A limit order", "No order"], a: 0, why: "Market orders fill straight away at the current price." },
        { q: "A sell limit at $60 on a $55 stock fills when…", o: ["The price rises to $60 or more", "Immediately", "The price falls to $50"], a: 0, why: "Sell limits wait for your price or better." },
      ],
    },
    {
      id: "earnings", title: "Earnings reports", mins: 3,
      body: "<p>Companies report their profits regularly. Analysts publish an <b>estimate</b> first. If actual <b>earnings per share (EPS)</b> beat the estimate, the stock often jumps; a miss often makes it fall, even if the company still made money. On the LCX, each company reports every 30 city days.</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-report"><b>GAMECORE · quarterly report</b><dl><dt>Expected EPS</dt><dd>$0.42</dd><dt>Actual EPS</dt><dd>$0.51</dd></dl></div><p class="lw-q">How will the stock likely react?</p><div class="lw-choices"><button type="button" class="btn btn-ghost" data-c="up">Rise</button><button type="button" class="btn btn-ghost" data-c="down">Fall</button></div><p class="lw-out" data-out></p>';
        host.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; U.$("[data-out]", host).innerHTML = b.dataset.c === "up" ? "Likely up: $0.51 beat the $0.42 estimate by about 21%. Surprises move prices." : "A beat this big usually pushes the price up, not down. (Though nothing is guaranteed.)"; });
      },
      quiz: [
        { q: "EPS stands for…", o: ["Earnings per share", "Equity price score", "Expected profit split"], a: 0, why: "Profit divided by the number of shares." },
        { q: "A company made a profit but missed the estimate. The stock…", o: ["Often falls anyway", "Must rise", "Can't move"], a: 0, why: "Prices react to results versus expectations." },
      ],
    },
    {
      id: "dividends", title: "Dividends", mins: 3,
      body: "<p>Some companies pay part of their profit to shareholders as a <b>dividend</b>. The <b>dividend yield</b> is the yearly dividend divided by the share price. On the LCX, McBITE, COCA NOVA, GREENVALE and others pay one with every earnings report, straight into your wallet.</p>",
      widget(host) {
        host.innerHTML = slider("Shares owned", 0, 500, 10, 100) + slider("Share price", 10, 200, 1, 58, "") + slider("Dividend yield", 0, 8, 0.1, 3.1, "%") + '<p class="lw-out" data-out></p>';
        const v = [100, 58, 3.1];
        const draw = () => { const yearly = v[0] * v[1] * (v[2] / 100); U.$("[data-out]", host).innerHTML = "Your shares are worth <b>" + fmt(v[0] * v[1]) + "</b>. At " + v[2].toFixed(1) + "% you'd receive about <b>" + U.fmtCents(yearly) + " a year</b>, or " + U.fmtCents(yearly / 12) + " per LCX report."; };
        bindSlider(host, 0, (x) => { v[0] = x; draw(); });
        bindSlider(host, 1, (x) => { v[1] = x; draw(); }, "", (x) => "$" + x);
        bindSlider(host, 2, (x) => { v[2] = x; draw(); }, "", (x) => x.toFixed(1) + "%");
        draw();
      },
      quiz: [
        { q: "A $100 stock pays $4 a year in dividends. Its yield is…", o: ["4%", "40%", "0.4%"], a: 0, why: "$4 ÷ $100 = 4%." },
        { q: "Companies that pay dividends are usually…", o: ["Mature and steady", "Brand-new startups", "Losing money"], a: 0, why: "Steady profits are needed to pay dividends reliably." },
      ],
    },
    {
      id: "compound", title: "Compound growth", mins: 3,
      body: "<p><b>Compounding</b> means your gains start earning gains of their own. Small yearly growth turns into a lot over enough time. Time in the market is your biggest helper.</p>",
      widget(host) {
        host.innerHTML = slider("Start with", 100, 20000, 100, 1000, "") + slider("Growth per year", 0, 15, 0.5, 7, "%") + slider("Years", 1, 50, 1, 30, "") + '<div data-chart></div><p class="lw-out" data-out></p>';
        const v = [1000, 7, 30];
        let ch = null;
        const draw = () => {
          const arr = []; for (let y = 0; y <= v[2]; y++) arr.push({ x: "Year " + y, v: v[0] * Math.pow(1 + v[1] / 100, y) });
          if (!ch) ch = LC.Chart.line(U.$("[data-chart]", host), arr, { height: 170, fmt: (x) => U.fmtShort(x), zeroBased: true }); else ch.update(arr);
          const end = arr[arr.length - 1].v, simple = v[0] * (1 + (v[1] / 100) * v[2]);
          U.$("[data-out]", host).innerHTML = "After " + v[2] + " years: <b>" + fmt(end) + "</b>. Without compounding (only earning on the original amount) it would be " + fmt(simple) + ".";
        };
        bindSlider(host, 0, (x) => { v[0] = x; draw(); }, "", fmt);
        bindSlider(host, 1, (x) => { v[1] = x; draw(); }, "", (x) => x + "%");
        bindSlider(host, 2, (x) => { v[2] = x; draw(); }, "", (x) => x + " yrs");
      },
      quiz: [
        { q: "$1,000 growing 10% a year for 2 years becomes…", o: ["$1,210", "$1,200", "$2,000"], a: 0, why: "$1,000 → $1,100 → $1,210: the second year earns on $1,100." },
        { q: "What helps compounding the most?", o: ["Time", "Checking prices hourly", "Trading every day"], a: 0, why: "The longer it runs, the bigger the snowball." },
      ],
    },
    {
      id: "allocation", title: "Asset allocation", mins: 3,
      body: "<p><b>Asset allocation</b> is how you split money between types of assets: <b>cash</b> (safe, grows slowly), <b>stocks</b> (grow more, swing more) and <b>property or businesses</b> (income, harder to sell quickly). Your split depends on your goals and how soon you need the money.</p>",
      widget(host) {
        host.innerHTML = slider("Stocks", 0, 100, 5, 60, "%") + slider("Property & businesses", 0, 100, 5, 20, "%") + '<div class="alloc-bar" data-bar></div><p class="lw-out" data-out></p>';
        const v = [60, 20];
        const draw = () => {
          let st = v[0], pr = Math.min(v[1], 100 - v[0]); const cash = 100 - st - pr;
          U.$("[data-bar]", host).innerHTML = '<i style="width:' + st + '%;background:#4f8cff"></i><i style="width:' + pr + '%;background:#e8a33c"></i><i style="width:' + cash + '%;background:#7d8590"></i>';
          const risk = st * 1 + pr * 0.6;
          U.$("[data-out]", host).innerHTML = "<b style='color:#8fb8ff'>Stocks " + st + "%</b> · <b style='color:#e8a33c'>Property " + pr + "%</b> · <b>Cash " + cash + "%</b>. " + (risk > 75 ? "An aggressive mix: more growth, bigger swings." : risk > 40 ? "A balanced mix." : "A cautious mix: steady, but slower growth.");
        };
        bindSlider(host, 0, (x) => { v[0] = x; draw(); }, "%");
        bindSlider(host, 1, (x) => { v[1] = x; draw(); }, "%");
        draw();
      },
      quiz: [
        { q: "Someone saving for 30 years can usually afford…", o: ["More in stocks", "Only cash", "Nothing in stocks"], a: 0, why: "A long time frame means time to recover from dips." },
        { q: "Cash is…", o: ["Safe but grows slowly", "The riskiest asset", "Guaranteed to beat stocks"], a: 0, why: "Cash rarely loses value suddenly, but rarely grows much either." },
      ],
    },
    {
      id: "realized", title: "Unrealized vs realized gains", mins: 3,
      body: "<p>If your shares rise in value but you still hold them, the profit is <b>unrealized</b>: on paper only, and it can vanish if the price drops. Once you <b>sell</b>, the profit (or loss) is <b>realized</b>, locked in. Your LCX portfolio shows both.</p>",
      widget(host) {
        host.innerHTML = '<p class="lw-q">You bought <b>20 shares at $40</b> ($800). The price is now:</p>' + slider("Current price", 20, 80, 1, 55, "") + slider("Shares to sell", 0, 20, 1, 0) + '<p class="lw-out" data-out></p>';
        const v = [55, 0];
        const draw = () => {
          const held = 20 - v[1], unreal = held * (v[0] - 40), real = v[1] * (v[0] - 40);
          U.$("[data-out]", host).innerHTML = "Still holding " + held + " shares: unrealized <b class='" + (unreal >= 0 ? "up" : "down") + "'>" + U.fmtSigned(unreal) + "</b>. Sold " + v[1] + ": realized <b class='" + (real >= 0 ? "up" : "down") + "'>" + U.fmtSigned(real) + "</b>.";
        };
        bindSlider(host, 0, (x) => { v[0] = x; draw(); }, "", (x) => "$" + x);
        bindSlider(host, 1, (x) => { v[1] = x; draw(); });
        draw();
      },
      quiz: [
        { q: "Your stock is up $300 but you haven't sold. That $300 is…", o: ["Unrealized", "Realized", "Gone"], a: 0, why: "It only becomes realized when you sell." },
        { q: "An unrealized gain can…", o: ["Shrink or disappear if the price falls", "Never change", "Only grow"], a: 0, why: "Until you sell, it moves with the price." },
      ],
    },
    {
      id: "dca", title: "Dollar-cost averaging", mins: 4,
      body: "<p><b>Dollar-cost averaging</b> means investing the same amount on a schedule, whatever the price. When prices are low, your money buys more shares; when high, fewer. It removes the stress of trying to pick the perfect moment.</p>",
      widget(host) {
        host.innerHTML = '<div class="lw-choices"><button type="button" class="btn btn-gold" data-run>New 12-month price path</button></div><div data-chart></div><p class="lw-out" data-out></p>';
        let seed = 41, ch = null;
        const run = () => {
          const p = path(seed++, 12, 50, 0.004, 0.09);
          if (!ch) ch = LC.Chart.line(U.$("[data-chart]", host), pts(p, "Month "), { height: 170 }); else ch.update(pts(p, "Month "));
          const dcaSh = p.reduce((a, x) => a + 100 / x, 0), lumpSh = 1200 / p[0], end = p[p.length - 1];
          U.$("[data-out]", host).innerHTML = "<b>$100 every month:</b> " + dcaSh.toFixed(2) + " shares, average cost " + U.fmtCents(1200 / dcaSh) + ", worth " + U.fmtCents(dcaSh * end) + ".<br><b>$1,200 on month 1:</b> " + lumpSh.toFixed(2) + " shares, worth " + U.fmtCents(lumpSh * end) + ". Sometimes one wins, sometimes the other; DCA smooths out bad timing.";
        };
        U.$("[data-run]", host).addEventListener("click", run);
        run();
      },
      quiz: [
        { q: "With dollar-cost averaging, a price drop means your next purchase…", o: ["Buys more shares", "Buys fewer shares", "Is cancelled"], a: 0, why: "Same dollars ÷ lower price = more shares." },
        { q: "The main benefit of DCA is…", o: ["You don't need to time the market", "Guaranteed profit", "No risk at all"], a: 0, why: "It reduces timing risk, not all risk." },
      ],
    },
  ];

  /* ---------- Screen ---------- */
  const L = () => S().learn;
  let el = null;
  function doneCount() { return LESSONS.filter((l) => L().done[l.id]).length; }

  function render(host) { el = host; }
  function show(host, p) {
    el = host;
    if (p && p[0] === "practice") return practice(p[1]);
    const l = p && LESSONS.find((x) => x.id === p[0]);
    if (l) return lesson(l);
    hub();
  }

  function hub() {
    const n = doneCount(), pr = LC.Market.summary("practice");
    el.innerHTML = '<div class="page learn">' +
      '<div class="panel learn-hero"><div><span class="eyebrow">LCX Academy</span><h2>Learn to Trade</h2><p>Sixteen short lessons on how the stock market works, each with something to try and a two-question quiz. Then practise on the real LCX prices with pretend money.</p>' +
      '<div class="learn-prog"><div class="bar"><i style="width:' + (n / LESSONS.length) * 100 + '%"></i></div><span><b>' + n + "</b> of " + LESSONS.length + " lessons complete</span></div></div>" +
      '<a class="learn-practice" href="#/learn/practice">' + ic("chart") + "<b>Practice account</b><span>" + U.fmt(pr.cash + pr.value) + " in pretend money</span><em>Open " + ic("arrow") + "</em></a></div>" +
      '<div class="lesson-grid">' + LESSONS.map((l, i) => {
        const done = L().done[l.id];
        return '<a class="lesson-card' + (done ? " done" : "") + '" href="#/learn/' + l.id + '"><span class="lc-num">' + (done ? ic("check") : i + 1) + '</span><span class="lc-text"><b>' + l.title + "</b><small>" + l.mins + " min · " + (done ? "Complete" : "Lesson + quiz") + "</small></span></a>";
      }).join("") + "</div>" +
      '<p class="muted small center">Lessons reward XP and achievements. Practice money is for learning only and can never be moved to your wallet. All companies are fictional.</p></div>';
  }

  function lesson(l) {
    const i = LESSONS.indexOf(l), next = LESSONS[i + 1], prev = LESSONS[i - 1];
    el.innerHTML = '<div class="page narrow learn">' +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/learn">' + ic("undo") + "All lessons</a>" +
      '<div class="panel lesson"><span class="eyebrow">Lesson ' + (i + 1) + " of " + LESSONS.length + " · " + l.mins + " min</span><h2>" + l.title + '</h2><div class="lesson-body">' + l.body + "</div></div>" +
      '<div class="panel lesson-widget"><h3 class="section-title">' + ic("play") + 'Try it</h3><div data-widget></div></div>' +
      '<div class="panel lesson-quiz"><h3 class="section-title">' + ic("target") + 'Quick quiz</h3><div data-quiz></div></div>' +
      '<div class="lesson-nav">' + (prev ? '<a class="btn btn-ghost" href="#/learn/' + prev.id + '">' + ic("undo") + prev.title + "</a>" : "<span></span>") + (next ? '<a class="btn btn-ghost" href="#/learn/' + next.id + '">' + next.title + " " + ic("arrow") + "</a>" : '<a class="btn btn-ghost" href="#/learn/practice">Practice account ' + ic("arrow") + "</a>") + "</div></div>";
    try { l.widget(U.$("[data-widget]", el)); } catch (e) { console.error(e); U.$("[data-widget]", el).textContent = "This activity couldn't load."; }
    quiz(l, U.$("[data-quiz]", el));
  }

  function quiz(l, host) {
    const answered = l.quiz.map(() => null); // null | "right" | "wrong-then-right"
    let firstTry = 0;
    host.innerHTML = l.quiz.map((q, qi) => {
      const order = U.shuffle(q.o.map((_, k) => k));
      return '<div class="qz" data-q="' + qi + '"><p class="qz-q"><b>' + (qi + 1) + ".</b> " + q.q + '</p><div class="qz-opts">' + order.map((k) => '<button type="button" data-k="' + k + '">' + q.o[k] + "</button>").join("") + '</div><p class="qz-why" hidden></p></div>';
    }).join("") + '<div class="qz-done" hidden></div>';
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]"); if (!b) return;
      const box = b.closest("[data-q]"), qi = Number(box.dataset.q), q = l.quiz[qi];
      if (answered[qi] === "right") return;
      const ok = Number(b.dataset.k) === q.a;
      const why = U.$(".qz-why", box);
      why.hidden = false;
      if (ok) {
        if (answered[qi] === null) firstTry++;
        answered[qi] = "right";
        b.classList.add("right");
        U.$$("button", box).forEach((x) => (x.disabled = true));
        why.innerHTML = "<b>Correct.</b> " + q.why;
        LC.Audio.play("good");
      } else {
        answered[qi] = "wrong";
        b.classList.add("wrong"); b.disabled = true;
        why.innerHTML = "<b>Not quite.</b> Try another answer.";
        LC.Audio.play("bad");
      }
      if (answered.every((a) => a === "right")) complete(l, firstTry, U.$(".qz-done", host));
    });
    if (L().done[l.id]) { const d = U.$(".qz-done", host); d.hidden = false; d.innerHTML = ic("check") + " You've completed this lesson. Answer again any time to practise."; }
  }

  function complete(l, firstTry, box) {
    const already = !!L().done[l.id];
    box.hidden = false;
    if (!already) {
      L().done[l.id] = Date.now();
      L().firstTry[l.id] = firstTry;
      const xp = 40 + firstTry * 20;
      LC.Progress.addXP(xp);
      LC.Storage.save();
      LC.Audio.play("achieve");
      box.innerHTML = ic("star") + " <b>Lesson complete!</b> +" + xp + " XP" + (firstTry === l.quiz.length ? " (perfect first try)" : "") + ". " + doneCount() + " of " + LESSONS.length + " done.";
      LC.bus.emit("invest", { area: "learn", id: l.id });
    } else box.innerHTML = ic("check") + " All correct. (Lesson already completed: no extra XP.)";
  }

  /* ---------- Practice account ---------- */
  let pracId = "MBLC", pracChart = null;
  function practice(id) {
    if (id && LC.Market.def(id)) pracId = id;
    const d = LC.Market.def(pracId);
    el.innerHTML = LC.MarketUI.SHADE + '<div class="page lcx learn-prac">' +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/learn">' + ic("undo") + "Lessons</a>" +
      '<div class="panel prac-head"><div><span class="eyebrow">Practice account</span><h2>Trade with pretend money</h2><p class="muted">Same live LCX prices, but this money is for practice only. It can\'t be moved to your wallet, and your wallet can\'t top it up.</p></div><button type="button" class="btn btn-ghost" data-reset>' + ic("redo") + "Reset to " + U.fmt(LC.CONFIG.lcx.practiceCash) + "</button></div>" +
      '<div class="panel" data-psum></div>' +
      '<div class="lcx-cogrid"><div class="lcx-main"><div class="panel"><div class="prac-pick">' + LC.CONFIG.lcx.companies.map((c) => '<button type="button" data-pick="' + c.id + '" class="' + (c.id === pracId ? "on" : "") + '">' + LC.MarketUI.logo(c.id, 24) + c.id + "</button>").join("") + '</div><div class="prac-co"><b>' + U.esc(d.name) + "</b> <span class='muted'>" + U.esc(d.industry) + ' · volatility ' + LC.Market.volRating(d.vol) + '</span></div><div data-chart></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("history") + 'Practice trades</h3><div data-tx></div></div></div>' +
      '<aside class="lcx-side"><div class="panel" data-ticket></div></aside></div></div>';
    pracChart = LC.Chart.line(U.$("[data-chart]", el), LC.Market.series(pracId, "1M"), { height: 220 });
    LC.MarketUI.tradePanel(U.$("[data-ticket]", el), { kind: "practice", id: pracId, onDone: pracLive });
    U.$(".prac-pick", el).addEventListener("click", (e) => { const b = e.target.closest("[data-pick]"); if (b) LC.Nav.go("learn/practice/" + b.dataset.pick); });
    U.$("[data-reset]", el).addEventListener("click", async () => {
      if (!(await LC.UI.confirm("Reset practice account?", "<p>All practice positions and history are cleared and you start again with " + U.fmt(LC.CONFIG.lcx.practiceCash) + " of pretend money.</p>", "Reset"))) return;
      S().lcx.practice = LC.Market.engine.newAccount("practice");
      LC.Storage.save();
      practice(pracId);
    });
    pracLive();
  }
  function pracLive() {
    const s = LC.Market.summary("practice"), start = LC.CONFIG.lcx.practiceCash, total = s.cash + s.value + s.reserved;
    const host = U.$("[data-psum]", el); if (!host) return;
    host.innerHTML = '<div class="stat-grid">' + LC.UI.stat("Practice cash", U.fmt(s.cash), "gold") + LC.UI.stat("Positions value", U.fmtCents(s.value)) +
      LC.UI.stat("Total vs start", '<span class="' + LC.MarketUI.cls(total - start) + '">' + U.fmtSigned(Math.round(total - start)) + "</span>") +
      LC.UI.stat("Realized P/L", '<span class="' + LC.MarketUI.cls(s.realized) + '">' + U.fmtSigned(s.realized) + "</span>") + "</div>" +
      (s.rows.length ? '<div class="prac-rows">' + s.rows.map((r) => '<a href="#/learn/practice/' + r.id + '">' + LC.MarketUI.logo(r.id, 22) + "<b>" + r.id + "</b> " + LC.MarketUI.shTxt(r.sh) + ' sh · <span class="' + LC.MarketUI.cls(r.pl) + '">' + U.fmtSigned(Math.round(r.pl)) + "</span></a>").join("") + "</div>" : "");
    const tx = U.$("[data-tx]", el); if (tx) tx.innerHTML = LC.MarketUI.txHtml(S().lcx.practice.tx, "all");
    if (total - start >= 500) LC.bus.emit("invest", { area: "practice" });
  }

  LC.Learn = { LESSONS, doneCount };
  if (root.document && LC.Nav) {
    LC.Nav.register("learn", {
      render, onShow: show,
      title: (p) => { const l = p && LESSONS.find((x) => x.id === p[0]); return l ? l.title : p && p[0] === "practice" ? "Practice Account" : "Learn to Trade"; },
    });
    LC.bus.on("city:tick", () => {
      if (LC.Nav.current() !== "learn" || !el || !U.$(".learn-prac", el)) return;
      if (pracChart) pracChart.update(LC.Market.series(pracId, "1M"));
      pracLive();
    });
  }
  if (LC.Progress) LC.Progress.addAchievements([
    { id: "learn_first", name: "First Lesson", desc: "Complete a Learn to Trade lesson.", icon: "book", cash: 0, xp: 50, check: () => Object.keys(S().learn.done).length >= 1 },
    { id: "learn_half", name: "Market Student", desc: "Complete 8 Learn to Trade lessons.", icon: "book", cash: 0, xp: 200, check: () => Object.keys(S().learn.done).length >= 8, progress: () => [Math.min(8, Object.keys(S().learn.done).length), 8] },
    { id: "learn_all", name: "LCX Graduate", desc: "Complete all 16 Learn to Trade lessons.", icon: "crown", cash: 0, xp: 600, check: () => LESSONS.every((l) => S().learn.done[l.id]), progress: () => [Object.keys(S().learn.done).length, LESSONS.length] },
    { id: "practice_pro", name: "Paper Profits", desc: "Grow the practice account by $500.", icon: "chart", cash: 0, xp: 150, check: () => { const s = LC.Market.summary("practice"); return s.cash + s.value + s.reserved - LC.CONFIG.lcx.practiceCash >= 500; } },
  ]);
})(typeof window !== "undefined" ? window : globalThis);
