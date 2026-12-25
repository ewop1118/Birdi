/* Gladiator · data/echo.js: home, afterward. The life before the arena comes back in small things: a smell, a bead, a name learned in the dark.
   Every entry comes once, and only to somebody who has lived the beginning. */
(function (GL) {
  "use strict";
  const E = GL.Events, L = GL.Life, pro = (G) => (G.flags && G.flags.pro) || null, D_ = () => GL.PROLOGUE[GL.G && GL.G.me ? GL.G.me.origin : "dacia"] || GL.PROLOGUE.dacia, has = (t) => (GL.G.me.traits || []).includes(t);
  const slave = (G) => G.phase === "slave" && G.flags.oath, up = (s) => s[0].toUpperCase() + s.slice(1), kin = (r) => r.split(",")[0].replace(/^Your /, "your ").replace(/^The /, "the ");
  /* the text is written when it is read, because it depends on where you are from */
  const ev = (id, w, day, ok, title, text, c) => E.LIST.push({ id: "echo_" + id, w, if: (G) => !!pro(G) && !!GL.PROLOGUE[G.me.origin] && (!!G.flags.oath || G.phase !== "slave") && G.day >= day && G.evSeen["echo_" + id] === undefined && ok(G, pro(G)), get title() { return title(D_()); }, get text() { return text(D_(), pro(GL.G) || {}); }, get c() { return c(D_(), pro(GL.G) || {}); } });
  const live = (G, p) => !p.quick;

  ev("first", 5, 9, () => true, () => "Something from home", (D) => D.echo[0], () => [
    { t: "Stand there a moment longer.", fx: { morale: 10 }, res: "Nobody hurries you. Half of the yard has a moment like this one, and the other half pretends that it does not." },
    has("loner") || has("proud") ? { t: "Go back to work before anybody sees.", fx: { xp: 25 }, res: "Bato has seen. He says nothing, loudly, for the rest of the day." } : { t: "Tell somebody about it.", fx: { rel: { bato: 5 }, morale: 6 }, res: "Bato listens to all of it. Then he tells you about a fishing boat, for an hour. It seems to be the price." },
    { t: "Say one word in your own language, quietly.", fx: { morale: 6, human: 3 }, res: "Across the yard a head turns. Somebody else's grandmother used that word too." }]);
  ev("second", 5, 60, () => true, () => "It happens again", (D) => D.echo[1], (D) => [
    { t: "Let it hurt. It is yours.", fx: { morale: 6, human: 3 }, res: "It does. Then it is evening, and there are beans." },
    has("joker") ? { t: "Make a joke of it.", fx: { rel: { bato: 4 }, morale: 8 }, res: "It is quite a good joke. You tell it twice. The second time you stop before the end." } : { t: "Put it into the wooden post.", fx: { xp: 40, cond: -5 }, res: "The post does not ask where you are from. Maro watches the last ten blows and says that they were honest." },
    { t: "Count who is still there. " + D.k.n + ". " + D.o.n + ".", fx: { morale: 10 }, res: "You say the names in order, like somebody checking a gate. Nobody has gone out of it since last night." }]);

  ev("kept", 5, 22, (G, p) => live(G, p) && p.keep !== "keepGone", (D) => up(D.keep.n), (D) => "Philaenis is changing a bandage when it falls out of your belt: " + D.keep.n + ". She picks it up and holds it to the light. “" + (slave(GL.G) ? "You are not supposed to own anything." : "You still carry this.") + "”", (D) => [
    { t: "“" + D.k.n + " would tell you the story better.”", fx: { rel: { philaenis: 6 }, morale: 8 }, res: "You tell it anyway. She ties the bandage a good deal more slowly than it needs." },
    { t: "Hold out your hand for it.", fx: { morale: 5 }, res: "She puts it there and closes your fingers over it, one at a time, as if they were also something that could be lost." },
    { t: "Ask her to keep it safe for you.", fx: { rel: { philaenis: 9 }, human: 3 }, res: "It goes into the box with her sister's comb. “Nobody robs a box that smells of vinegar,” she says." }]);
  ev("shelf", 6, 22, (G, p) => live(G, p) && p.keep === "keepGone", () => "The shelf behind the lamp", (D) => "The dealer's clerk has come from the port with papers for the school. He waits until nobody is near. Then he puts something small on the wall between you, and looks at the sky. It is " + D.keep.n + ". “One item,” he says. “No value. I had to dust it.”", (D) => [
    { t: "Take it, and thank him.", fx: { morale: 16, human: 2 }, res: "“For what?” he says. “There is nothing written down.” He is quite pink. He forgets his hat, and has to come back for it." },
    { t: "“Why did you keep it?”", fx: { morale: 13 }, res: "He thinks about it for longer than the question needs. “Nobody has ever asked me to lose anything before,” he says. “They only ask me to find it.”" },
    { t: "Ask what became of the others in the line.", fx: { morale: 10, human: 6 }, res: "He knows. He knows every one, and the price, and the street. It takes him some time. " + up(D.keep.n) + " is in your hand while he says it." }]);

  /* somebody from the ship. Never from your own country, because you could not have forgotten them */
  const met = () => (GL.PROLOGUE.CAPTIVES || []).filter((q) => q.from !== GL.G.me.origin);
  ev("ship", 5, 34, live, () => { const q = met().find((v) => v.id === "yufa") || met()[0]; return q.n; }, (D, p) => { const q = met().find((v) => v.id === "yufa") || met()[0]; return (q.id === "yufa" ? "The boy holding the mules outside the gate has grown a hand's width since the ship. “I said it,” says Yuften. “Horses. I said it before they asked. They gave me mules, but it is nearly the same word.”" : "A shepherd stands at the gate with eleven of somebody else's goats. It is " + q.n + ", from the ship. “A hundred and four,” he says. “I am starting again from eleven.”") + (p.cup === "cupGave" ? " He has a water skin, and he holds it out to you first." : p.cup === "cupHalf" ? " He has a water skin. He drinks half, very exactly, and passes it over." : " He has a water skin. He looks at it, and at you, and it takes him a moment. Then he holds it out."); }, (D, p) => [
    { t: "Drink, and ask him how he is.", fx: { morale: 9, human: 3 }, res: "He tells you. It is not all good, and he tells you that too. He knows where two of the others are." },
    p.cup === "cupKept" || (p.cup !== "cupGave" && p.cup !== "cupHalf") ? { t: "“I should have passed it back.”", fx: { human: 6, morale: 4 }, res: "“Yes,” he says. He has thought about it too. “I would have drunk it as well. I only want you to know that I saw.” Then he laughs, and it is finished." } : { t: "Say his name properly.", fx: { morale: 10 }, res: "You learned it in the dark, and it comes out right. He stands differently for the rest of the time that he is there." },
    { t: "Give him something from the kitchen.", fx: { human: 5, rel: { bato: 2 } }, res: "Half a loaf and an onion. He hides them with great skill. You all learned that on the same ship." }]);

  /* the one that you fought with bare hands */
  ev("rival", 4, 48, live, (D) => "A story about " + D.f.n, (D, p) => "A trader at the gate has come from your part of the world. He knows " + D.f.n + ". Everybody does, now. “He tells it in every inn,” says the trader. “How he fought {n} with bare hands, before {n} was anybody. ".replace(/\{n\}/g, GL.G.me.name) + (p.win ? "In his telling, it takes four men to pull you off him.”" : "In his telling, he wins. In his telling, it takes him an hour.”"), (D, p) => [
    { t: p.win ? "“There were no four men.”" : "“It was about as long as it takes to boil an egg.”", fx: { fame: 4, morale: 6 }, res: "The trader is delighted. It is a much better story with two endings, and he will sell both." },
    { t: "“Did he say what happened that night?”", fx: { human: 4 }, res: "“He stops there,” says the trader. “He always stops at the fight. Then he buys everybody a drink, and goes home early.”" },
    { t: "Send a message: next time, bring gloves.", fx: { fame: 7 }, res: "By the time that it gets there it will be a poem. You have seen how these things travel." }]);

  /* and the one that you hid */
  ev("child", 6, 96, live, (D) => "News of " + D.k.n, (D) => "A letter has come by five different hands, and it shows. Somebody has paid a scribe for four lines. " + (D.k.n + " is alive. ") + "Nobody ever searched " + D.cap.hide + ". There is a line at the bottom in different ink, in letters that lean over: “I STAYED WHERE YOU PUT ME.”", (D) => [
    { t: "Read it until the light goes.", fx: { morale: 25 }, res: "Then you go on, because by that time you know it. Four lines. They get longer." },
    { t: "Write back.", fx: { morale: 18, human: 4, rel: { philaenis: 4 } }, res: "Philaenis holds the pen. You talk for an hour, and what she writes is: “I am well. I eat. Do not learn to fight.” She says that it was all in there." },
    { t: "Send what you can.", need: { money: 40 }, fx: { money: -40, why: "Sent home", cat: "living", morale: 22, human: 8 }, res: "Forty sesterces, by five hands. If five come out at the other end, it will still be shoes for " + kin(D.k.r) + "." }]);

  /* ---- what the yard says to somebody from there ---- */
  const YARD = {
    dacia: ["You are the one from the mountains? Is it true about the wolves?", "Somebody said that Dacians laugh when they fight. You do not. It is worse."], thrace: ["The mule stopped biting when you walked past. What did you do?", "A real Thracian, fighting as a Thracian! They could charge double."],
    gaul: ["You are a smith's child? Then look at this buckle. No, look at it properly.", "Gauls, they told me, talk all night. You do not even start."], britannia: ["Is it true that it rains there from below?", "You people paint yourselves blue? Before or after?"],
    germania: ["You sleep with your back to the wall. So did the last one from the forest.", "What is the word for “sun” in your language? Do you have one?"], numidia: ["How do you stand in this heat and look cool? Is it a trick?", "You were counting wells in your sleep again. You got to nine."],
    egypt: ["Did you really worship cats? The cat in the kitchen wants to know.", "They say that it is all sand there. You said mud. You sounded homesick for mud."], syria: ["What would this cloak fetch in Palmyra? ...That little?", "You bargained with the cook for an onion. And he thanked you. Teach me."],
    greece: ["Say something in Greek. Go on. ...Was that about me?", "I asked a simple question, and you asked me what I meant by “simple”."], italy: ["You were born free, a day's walk from here? And they still sold you?", "Your people grow this wine? Then you know what they put in ours."],
  };
  const line = L.line; L.line = (who, f) => { const G = GL.G; return f && f.id !== "me" && !who && pro(G) && YARD[G.me.origin] && Math.random() < (G.day < 40 ? 0.14 : 0.04) ? YARD[G.me.origin][Math.floor(Math.random() * 2)] : line(who, f); };
  GL.YARDTALK = YARD;
})(globalThis.GL);
