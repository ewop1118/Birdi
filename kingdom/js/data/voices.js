/* Sovereign · data/voices.js
   How the people of the world speak. A ruler's greeting, their answer to a proposal and the
   ambition they nurse all come from their strongest trait and from how they feel about you, so a
   wrathful king at war and a kind queen who owes you a favour never sound alike.
   Lines are picked deterministically (by character, day and topic), so re-opening a panel does not
   reshuffle what was just said. */
import { TRAITS } from "./defs.js";

// which personal trait sets the voice, strongest first
const ORDER = ["wrathful", "cruel", "zealous", "paranoid", "greedy", "ambitious", "deceitful", "brave", "craven", "kind", "generous", "just", "honest", "calm", "cynical", "content", "diligent", "lazy", "arbitrary", "trusting"];
export function voiceOf(c) {
  if (!c) return "calm";
  for (const t of ORDER) if (c.traits.includes(t)) return t;
  return "calm";
}
const band = (rel) => (rel <= -40 ? "hate" : rel < -5 ? "cold" : rel < 30 ? "fair" : "warm");
const pick = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];

/* Greetings by voice and feeling. {you} is your name, {realm} theirs. */
const GREET = {
  wrathful: { hate: ["You dare send to me? Speak quickly, before I remember what you are.", "Every day I wake and think of the insult. Say your piece."], cold: ["I have little patience and less for you. What is it?", "Say it plainly. I do not like being made to wait."], fair: ["Well? I hope this is worth the ride.", "You have my ear, for now."], warm: ["Ha! A friend at last. Sit, drink, and tell me whom we are angry with today.", "You I can stomach. Speak."] },
  cruel: { hate: ["I keep a cell ready for your envoys. Choose your words with that in mind.", "How I would enjoy seeing you kneel."], cold: ["Your man trembles. Good. What do you want?", "Weakness sends envoys. Strength sends armies. Which are you?"], fair: ["Interesting. You have something I want, perhaps.", "Speak. I am in a forgiving mood, which is rare."], warm: ["You are useful to me. Long may it last.", "My friend. My enemies fear you almost as much as they fear me."] },
  zealous: { hate: ["Heaven sees what you have done, and so do I.", "I pray for your soul. I do not expect the prayer to be answered."], cold: ["The bishops tell me you are not to be trusted. I am inclined to believe them.", "Do you keep the feasts in your country? I wonder."], fair: ["God keep you. What brings your envoy to my court?", "Peace be with you, and with your house."], warm: ["Brother in faith, you are welcome here. Let us pray together before we talk.", "A godly ruler is a rare jewel. Speak, friend."] },
  paranoid: { hate: ["I know of your agents. Every one of them.", "Search him. Search them all. Then let him speak."], cold: ["Why now? What do you know?", "Your letters always come when I am weakest. Strange, is it not?"], fair: ["Speak, but I will have it written down.", "Everyone wants something. What is it you want?"], warm: ["You, at least, have never lied to me. I think.", "There are few I trust. You are nearly one of them."] },
  greedy: { hate: ["Unless you have come to pay what you owe, go away.", "Your realm grows poorer by the day. I hope to profit from it."], cold: ["What is in it for me? Begin there.", "My treasurer tells me you are not worth the ink."], fair: ["Gold talks, and I am listening.", "A bargain, is it? I do like a bargain."], warm: ["My favourite customer! What shall we buy and sell today?", "Our coffers both grow fat when we are friends."] },
  ambitious: { hate: ["One day your crown will look well on my table.", "You stand where I mean to stand. Remember that."], cold: ["I am going places. I am not sure you are coming with me.", "Speak. My time is precious; my plans are many."], fair: ["Perhaps we can be of use to one another.", "The world is changing. Those who move first will rise."], warm: ["Together we could take half the continent. Think on it.", "You have the look of someone going somewhere. I like that."] },
  deceitful: { hate: ["My dear friend! How I have missed your letters.", "Such a pleasure, as always. Do sit. Mind the wine."], cold: ["Of course I am glad to see your envoy. Why would I not be?", "Rumours, rumours. You must not believe what they say of me."], fair: ["Let us be honest with one another, as I always am.", "I have only your interests at heart. Truly."], warm: ["Between us, there need be no secrets. Well, few.", "My closest ally! Let me tell you something no one else knows."] },
  brave: { hate: ["Meet me in the field and we will settle this like warriors.", "I do not fear you. Come, if you dare."], cold: ["I respect courage. I have not yet seen yours.", "Speak like a soldier: short and true."], fair: ["Well met. I would rather talk than fight, though I can do either.", "A fair word for a fair ruler."], warm: ["I would ride beside you into any battle. Say what you need.", "Comrade! It does my heart good to hear from you."] },
  craven: { hate: ["Please, there is no need for anger. Surely we can talk.", "My guards are just outside. I mention it only in passing."], cold: ["I hope you have not come to threaten me.", "I want no trouble. None at all."], fair: ["Peace is the wisest course, do you not agree?", "Let us keep things quiet between our realms."], warm: ["I sleep better knowing you are my friend.", "Thank heaven for you. The world is full of wolves."] },
  kind: { hate: ["I do not hate you. But you have made my people suffer, and I cannot forget it.", "It grieves me to speak to you this way."], cold: ["I hope your people are well, at least.", "I would like to think better of you. Help me to."], fair: ["You are welcome. Have your riders been fed?", "How fares your realm? I hear the harvest was hard."], warm: ["My friend! Come in out of the cold. What can I do for you?", "You have been good to us. We will not forget it."] },
  generous: { hate: ["Even to an enemy, I will offer bread. Not much else.", "I have given much to many. Never to you."], cold: ["Take some wine, at least, before you begin.", "I give freely, but not blindly."], fair: ["Be welcome at my table. Ask, and we shall see.", "There is enough in this world for all of us, if we share it."], warm: ["Whatever you need, you have only to ask.", "My house is your house. Take what you will."] },
  just: { hate: ["The law will judge you, in this world or the next.", "You have broken faith, and the law remembers."], cold: ["I will hear you fairly. That is all I promise.", "State your case. I will weigh it."], fair: ["Speak, and I will judge your request on its merits.", "A fair hearing for a fair request."], warm: ["You keep your word. That is worth more to me than gold.", "There is no ruler I would rather deal with. Speak."] },
  honest: { hate: ["I will not pretend. I do not like you, and I do not trust you.", "Plainly: you have wronged us."], cold: ["I will be frank: I am wary of you.", "You will get no flattery here. Speak."], fair: ["Say what you mean and I will do the same.", "Plain dealing makes good neighbours."], warm: ["I am glad to see your seal. Truly.", "You have always been straight with me. Let us keep it so."] },
  calm: { hate: ["I have no wish to shout. I have every wish that you leave.", "Let us be brief."], cold: ["Go on.", "I am listening."], fair: ["Welcome. Take your time.", "Sit. There is no hurry."], warm: ["Good to hear from you, as ever.", "Friend. What can I do for you?"] },
  cynical: { hate: ["Spare me the speeches. Everyone has a price; yours is too high.", "Whatever you are about to swear, I do not believe it."], cold: ["Oaths are wind. Treaties are paper. What else have you got?", "Let me guess: you want something."], fair: ["Fine words. Let us see if they are worth anything.", "Everyone is my friend until they are not. Speak."], warm: ["You are the only one in this game I almost like.", "Well, well. Not everyone is a fool, then."] },
  content: { hate: ["I wanted only peace. You would not let me have it.", "Leave us in peace. That is all I ask of you."], cold: ["We want nothing from you, and hope you want nothing from us.", "We are quiet folk here. Keep it that way."], fair: ["Welcome, neighbour. We are content as we are.", "Good harvests and quiet borders. What more is there?"], warm: ["Friend and neighbour! We are glad of you.", "May our borders stay quiet and our cups full."] },
  diligent: { hate: ["I have no time for you.", "My clerks have a list of your wrongs. It is long."], cold: ["Be quick. There is work to be done.", "I have read your letter twice. I remain unconvinced."], fair: ["I have read your proposals. Let us go through them.", "To business, then."], warm: ["Your treaties are always in order. A pleasure to deal with you.", "Let us get to work, friend."] },
  lazy: { hate: ["Must I really deal with this today?", "Go and bother someone else."], cold: ["Yes, yes. What is it now?", "Can this not wait until after dinner?"], fair: ["Oh, it is you. Well, sit down then.", "Let us not make this tiring."], warm: ["Ah, my friend. Let us talk over a long lunch.", "Nothing that needs doing today, I hope?"] },
  arbitrary: { hate: ["I have decided I dislike you. That is reason enough.", "Today I am minded to hang envoys. Tomorrow, who knows?"], cold: ["I may hear you. I may not.", "My mood is uncertain. Speak quickly."], fair: ["Speak, while I am in good humour.", "Perhaps. It depends on what you say."], warm: ["Today I like you very much!", "You amuse me. That is worth a great deal."] },
  trusting: { hate: ["I trusted you once. I will not make that mistake again.", "You broke my trust. That is not easy to do."], cold: ["I want to believe you. Give me a reason.", "I always hope for the best of people."], fair: ["Of course, friend. What do you need?", "I am sure we can come to an understanding."], warm: ["Anything for you. You know that.", "I would trust you with my life."] },
};

/* What they say when they agree or refuse. */
const YES = {
  wrathful: ["Fine! Done. Now leave me.", "Agreed, and woe to whoever stands against us."],
  cruel: ["Very well. Do not make me regret it.", "Agreed. Disappoint me and you will learn what I do to those who disappoint me."],
  zealous: ["It is God's will. So be it.", "We shall pray on it, and the answer is yes."],
  paranoid: ["Yes. But I will be watching.", "Agreed. My spies will see that you keep to it."],
  greedy: ["A profitable arrangement. Agreed.", "Yes, and may it make us both rich."],
  ambitious: ["Yes. This is only the beginning.", "Agreed. Together we rise."],
  deceitful: ["Of course! I would never go back on my word.", "Agreed, my dearest friend. Agreed."],
  brave: ["Done, and my sword is yours.", "Agreed. Let our enemies tremble."],
  craven: ["Yes, yes, that seems safest.", "Very well, if it keeps the peace."],
  kind: ["Gladly. May it bring good to both our peoples.", "Yes, with all my heart."],
  generous: ["Freely given.", "Yes, and take a cask of wine for the road."],
  just: ["It is fair. I agree.", "The terms are just. Let it be written."],
  honest: ["Yes. You have my word, and I keep it.", "Agreed, plainly and gladly."],
  calm: ["Very well.", "Agreed."],
  cynical: ["Fine. It will last as long as it suits us both.", "Why not? Nothing lasts anyway."],
  content: ["Yes, if it keeps things quiet.", "Agreed. Now let us both get back to our fields."],
  diligent: ["Agreed. My clerks will have it drawn up by morning.", "Yes. I have checked every clause."],
  lazy: ["Fine, fine. Where do I sign?", "Yes, if it means no more letters."],
  arbitrary: ["Yes! I feel like saying yes today.", "Why not? Agreed."],
  trusting: ["Of course I agree. I trust you.", "Yes, friend."],
};
const NO = {
  wrathful: ["You insult me with this! Get out!", "No. And if you ask again, I will send your envoy back in pieces."],
  cruel: ["No. I enjoy watching you beg, though.", "Refused. Try again when you have something I want."],
  zealous: ["Heaven does not will it.", "I have prayed, and the answer is no."],
  paranoid: ["No. I see what you are trying to do.", "A trap. I am not so easily caught."],
  greedy: ["Not for so little.", "No. My treasurer laughed at it."],
  ambitious: ["That would not help me. No.", "No. I have bigger plans than this."],
  deceitful: ["Alas, my hands are tied. Truly, I am heartbroken.", "Nothing would please me more, but sadly, no."],
  brave: ["No. I fear nothing you can threaten.", "Refused. Come and change my mind, if you can."],
  craven: ["I... cannot. Please do not be angry.", "It is too dangerous. I am sorry."],
  kind: ["I am sorry, but I cannot do that to my people.", "Forgive me. No."],
  generous: ["Even I cannot give this away.", "Ask me for something else, friend. Not this."],
  just: ["It would not be fair. No.", "The terms are unjust. I refuse."],
  honest: ["No. I will not pretend otherwise.", "Plainly, no."],
  calm: ["No.", "I think not."],
  cynical: ["And what happens when it no longer suits you? No.", "No. I have seen how these things end."],
  content: ["We want nothing to do with it.", "No. We are happy as we are."],
  diligent: ["I have studied it. It does not serve us.", "No. The numbers do not work."],
  lazy: ["Too much trouble. No.", "I cannot be bothered with this."],
  arbitrary: ["No. Do not ask me why.", "No. Perhaps tomorrow. Perhaps never."],
  trusting: ["I wish I could. Not this time.", "I am sorry, friend. Not this."],
};

/* The ambition a character nurses, by temper, shown on their sheet. */
const AMBITION = {
  ambitious: ["to wear a crown greater than the one they were born to", "to see their house rule from sea to sea"],
  greedy: ["to have the fattest treasury on the continent", "to own every toll-bridge between here and the coast"],
  zealous: ["to raise a cathedral that will outlast their name", "to see every soul in the realm at mass"],
  brave: ["to win a battle the minstrels will sing for a hundred years", "to unhorse the greatest knight alive"],
  cruel: ["to see their rivals humbled and their heirs scattered", "to be feared in every hall of the continent"],
  kind: ["to see no child in their lands go hungry", "to leave the realm gentler than they found it"],
  generous: ["to be remembered as the most open-handed ruler of the age", "to found an almshouse in every town"],
  just: ["to give the realm a code of laws that will outlive them", "to see a fair judge in every town"],
  paranoid: ["to root out every traitor at court", "to sleep one night without fear"],
  deceitful: ["to hold the secrets of every court in their hand", "to be owed a favour by every ruler alive"],
  craven: ["to die old, in bed, far from any battlefield", "to keep out of everyone's wars"],
  content: ["to see their children grow up in peace", "to keep the realm exactly as it is"],
  diligent: ["to see every ledger in the realm balanced", "to finish what their parents began"],
  lazy: ["to hunt every day of the year", "to be left alone with good wine"],
  cynical: ["to outlive everyone who ever lied to them", "to prove that every oath has a price"],
  calm: ["to see their house endure", "to be remembered as wise"],
  wrathful: ["to avenge every insult ever offered to their house", "to burn the castle of their worst enemy"],
  honest: ["to keep every promise they have ever made", "to be trusted by friend and foe alike"],
  arbitrary: ["whatever pleases them this week", "to be obeyed without question"],
  trusting: ["to see peace among all the realms", "to have friends in every court"],
};

export function greeting(c, rel, seed = 0) {
  const v = voiceOf(c);
  const g = GREET[v] || GREET.calm;
  return pick(g[band(rel)], seed + (c ? c.id : 0));
}
export function answer(c, yes, seed = 0) {
  const v = voiceOf(c);
  return pick((yes ? YES : NO)[v] || (yes ? YES.calm : NO.calm), seed + (c ? c.id * 3 : 0));
}
export function ambition(c) {
  const v = voiceOf(c);
  const a = AMBITION[v] || AMBITION.calm;
  return pick(a, c ? c.id : 0);
}
/* A short character summary in words: "a brave and generous lord, quick to the sword". */
export function temperament(c) {
  if (!c) return "";
  const names = c.traits.filter((t) => TRAITS[t]).slice(0, 3).map((t) => TRAITS[t].name.toLowerCase());
  if (!names.length) return "";
  return names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}
