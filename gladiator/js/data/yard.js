/* Gladiator · data/yard.js: what is said over the sand in the training yard. {n}: whoever shows you how it is done */
(function (GL) {
  "use strict";
  GL.COACH = {
    show: ["Watch {n}. Then you.", "{n}! Show them. Once.", "Like this. No, not like you. Like {n}.", "Eyes on {n}. The feet, not the face."],
    str: { good: ["The post felt that one.", "Again, exactly like that.", "There. Now I am awake.", "They heard that in Nola."], bad: ["You are hitting it. You should be moving it.", "The post is winning.", "Lift with the legs! The arm is only the end of it.", "Was that the blow, or were you waving?"] },
    agi: { good: ["It missed you. That is the whole art.", "Good. Now look bored while you do it.", "Yes! The bag is getting angry.", "Your feet knew it before you did."], bad: ["The bag does not feel sorry for you.", "You looked at it. Do not look. Move.", "That is a sack of sand, and it is faster than you.", "Bend the knees! They are free!"] },
    end: { good: ["Breathe out on the jump. Yes!", "One more. It is always one more.", "You could carry the mail.", "Good. Do not smile. Breathe."], bad: ["Pick them up! The feet!", "The log is not going to move for you.", "You are breathing like a bellows with a hole in it.", "My grandmother jumped that with a goose under her arm."] },
    tec: { good: ["That is the place. Remember it.", "A small hole is enough.", "Clean. I could have shaved with it.", "The straw is impressed."], bad: ["Point first. Then the arm. Then the man.", "You hit him. You were not asked to hit him there.", "Slowly is allowed. Wrong is not.", "The straw man is laughing at you. Listen."] },
    cha: { good: ["Now the last row, as well.", "Hold it. Hold it. Yes!", "Even I nearly clapped.", "They would have thrown figs."], bad: ["You look like a man hanging up washing.", "Bigger! They have paid!", "Chin up. The crowd is above you, not in your sandals.", "Do that again, but as if you liked yourself."] },
    idle: ["Rest is also training. That is enough of it.", "Whoever leans on a post, digs a new one.", "I have seen worse. I will not say when.", "Sand is patient. I am not.", "Water first. Then complaining.", "The wooden one is twice as heavy. Life is twice as long, if you use it."],
  };
  /* walking over to somebody in the middle of their work. By temper: what they say to praise, to correction, and to a dare */
  GL.YARDSAY = {
    hot: { praise: "“I KNOW it was good!” They are pleased. They hit the post much too hard, and have to go and look for the sword.", fix: "“My elbow is FINE!” The elbow is in. You say nothing. You are getting good at this.", dare: "“NOW?” The sword is already in the air. You are both out of breath, and grinning like boys." },
    cool: { praise: "A nod. They are waiting to hear what was wrong with it.", fix: "They do it again, with the foot where you put it. Then once more, to be certain. “Yes,” they say. That is a speech.", dare: "“What would that prove?” You have to admit that you do not know." },
    vain: { praise: "“Which part?” they say. You tell them which part. “And the other part?” It takes a while.", fix: "“That is how it is done NOW,” they say. When you look back, they are doing it your way.", dare: "They look round, to see who is watching. Nobody is. “Perhaps later,” they say." },
    soft: { praise: "They go red up to the ears. For the rest of the hour they do everything twice as well, and drop the shield once.", fix: "“Sorry,” they say. “Sorry.” It is better afterward, but you wish that you had started with something nice.", dare: "They let you win. You can tell. They hope that you cannot." },
    odd: { praise: "“Thank you! I have no idea what I did!”", fix: "They try it your way, and then upside down, and then with the wrong hand. The third one is really quite good.", dare: "“First one to laugh loses!” You lose at once. You have not laughed like that for weeks." },
  };
})(globalThis.GL);
