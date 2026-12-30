// Post-bite conversations. Keep the customer's last answer and opening in
// their own record, independent of the chair or route assigned to them.
const shiftTalk=(()=>{
  const home=[
    ["A boy asked for a book about being brave. I gave him one about a mouse.","I found a pressed flower in the returns. Still blue.","They’re cutting our library hours again.","Remember my little mouse? He’s reading to his sister now.","Someone’s underlined every mention of sunrise in the old almanac.","I left a book outside for the man who sleeps by the bins."],
    ["The press spat a whole page out backwards. Looked better that way.","My sister wants me to print her wedding invitations. All four hundred.","Ink on my thumb again. My mum still checks.","She’s down to sixty guests. I could’ve written them by hand.","I printed my first byline today. They got the surname wrong.","Found a photograph in the rollers. It’s this street without the lamps."],
    ["I’m letting out a suit for a man who swears it’s shrunk.","My first apprentice is opening her own place.","You can tell how someone walks by which cuff wears out.","He brought me a cake. I told him to share it.","She put my name in gold on the little sign by the till.","I’ve saved the lining from that coat. Enough for a child’s waistcoat."],
    ["There’s a piano upstairs that goes flat every Thursday.","My daughter sent me a recording of the sea. As if I don’t live here.","Someone paid me in eggs. I took the lot.","Found the problem. They dry their sheets over it.","I played her recording backwards. You can hear her laughing.","Two of the eggs hatched. I’ve named them after composers."]
  ];
  const jobsHere=[
    ["Last orders already?","Someone’s been leaving coins under the mats.","Was that a glass breaking?","Do you get a break behind there?"],
    ["You ever get a fare who just wants to talk?","I used to know every turning here.","That meter makes me nervous.","Do you drive all night on your own?"],
    ["I know that handwriting.","Bills I can take. It’s the little white envelopes.","Is the sorting office still freezing?","You must know everyone’s birthday."],
    ["You sharpen that yourself?","My dad used to save the paper for the fire.","I never know how much to ask for.","My gran could feed six on the scraps."],
    ["I heard a rattle at the back.","Could you check the latch twice?","Don’t shine that up at the bedroom.","Does anyone ever check on you?"]
  ];
  const wet=["My socks are soaked through.","The rain’s getting in under the sill.","Smell that? Wet rope and diesel.","I lost an umbrella to the wind."];
  const change=["You blinked when I did. You’re copying me.","Your hands are cold through my gloves.","You turned before I called you.","Your eyes caught the light like a fox’s."];
  const rumours=["Someone’s buying every mirror on Friday Street.","They’ve been finding birds with no marks on them.","A woman asked the time and every watch stopped.","A man at the bus stop says the bells ring underground."];
  const follow={
    kind:["I tried what you said.","I thought about what you said on the way home.","I’m glad you listened last time."],
    route:["I took the long way like you said.","You still taking notes on my walk home?","I had company on the way back for once."],
    cold:["I’ll keep it short this time.","Still too busy for me?","I won’t keep you."],
    hide:["You changed the subject last time.","Still keeping quiet?","No more excuses tonight."],
    secret:["I kept your secret.","I haven’t told a soul.","Nobody’s going to hear it from me."]
  };
  function talk(i,done){
    const k=who(i),a=regulars.get(k),c=humanity.record(),n=town().night;
    const b=(c.guests??={})[k]??={visits:0,trust:0};
    const j=b.visits, variant=(j+i)%4, relation=c.relations[a.name];
    const wary=relation==="victim"&&town().spared.includes(a.name);
    const gone=town().missing.at(-1), clothes=[look.outfit,look.cloth,look.wear,look.shoes].join("/");
    const arc=a.arc||home[k], line=arc[Math.floor(j/2)%arc.length];
    const options=[
      [b.clothes && b.clothes!==clothes,"New clothes? I almost walked straight past you."],
      [gone && b.gone!==gone,"Has anyone heard from "+gone+"? I keep thinking I see them."],
      [j%2===0,line],
      [c.rain,wet[variant]],
      [b.answer,follow[b.answer]?.[j%3]],
      [evolution.knows("Pulse"),change[variant]],
      [true,rumours[variant]],
      [true,jobsHere[jobIndex()][variant]]
    ];
    const candidates=options.filter(([ok,t])=>ok&&t!==b.last&&t!==b.before).map(x=>x[1]);
    const rumour=humanity.rumour(a);
    const speech=rumour || (wary?(b.last==="I remember your teeth."?"Why did you let me live?":"I remember your teeth."):
      candidates[j%2===0?0:(n+k)%candidates.length]);
    const choices=[];
    function reply(label,type,warm,text,tip=0){
      choices.push([label,()=>{
        if(rumour)delete c.voiceRumour;
        b.before=b.last;b.last=speech;b.visits++;b.answer=type;b.clothes=clothes;
        if(gone&&speech.includes(gone))b.gone=gone;
        b.trust=clamp(b.trust+warm,-4,6);
        if(!town().known.includes(a.name))town().known.push(a.name);
        const close=warmth();
        close[k]=clamp((close[k]??1)+warm,0,6);
        story.trust[k]=clamp((story.trust[k]??2)+warm,0,6);
        story.tips=(story.tips||0)+tip;
        if(type==="cold"){
          c.score=Math.max(0,c.score-4);
          c.relations[a.name]="enemy";
          if(saveData.watch)saveData.watch.heat=Math.min(100,saveData.watch.heat+3);
        } else if(type==="secret"){
          const believes=relation==="ally"||(!wary&&relation!=="enemy"&&story.trust[k]+close[k]+c.score/25>=Math.min(8,n+echoes.count)*.55);
          c.relations[a.name]=believes?"ally":"enemy";
          if(!believes){c.strain+=4;text="I’m writing this down. Someone has to believe me.";}
        } else if(type==="hide"){
          c.strain+=Math.min(8,n+echoes.count);
          if(relation!=="enemy")c.relations[a.name]="guarded";
        } else if(type==="route")b.route=true;
        else if(b.trust>=2&&!wary)c.relations[a.name]="ally";
        panel(a.name,text,[["Finish the order",done]]);
      }]);
    }
    const route=["past the first crossing","down the middle street","past the park wall","from the north end"][i];
    if(k<4 || wary)reply("Tell the truth","secret",1,["I’ll keep watch.","I’ll lose the photograph.","I’ll stitch up the collar.","I’ll play over the noise."][i]);
    reply(wary?"I’m sorry.":"I’m listening","kind",1,wary?"Then give me space.":(j%2===0?["It’s good to say that out loud.","You don’t make me feel daft.","That’s stayed with me all week."][j%3]:arc[Math.floor(j/2)%arc.length]),2);
    reply("Walking home alone?","route",0,k<4?"I go "+route+" after work. Why?":"I take the first quiet street I can find. You’ll recognise my coat.");
    if((n+k)%2)reply("Change the subject","hide",1,"All right. We’ll talk about something else.");
    else reply("Keep it to yourself","cold",-1,"You know what? I think I’ll tell someone.");
    panel(a.name+" · "+a.job,speech,choices);
  }
  function chatter(){
    const seats=(humanity.record().seats||[]).filter(k=>k!==null);
    const pairs=[
      ["You left your scarf on the bus.","That’s the third one this winter."],
      ["You hear that whistle?","Ferry’s early. Drink up."],
      ["Did you see the rent notice?","Turned mine face down."],
      ["How’s your sister?","Better. She’s arguing with me again."],
      ["That woman’s outside again.","Don’t point. She can see us."],
      ["You still owe me a dance.","When you learn to count to three."],
      ["You been down to the water?","Tide brought somebody’s shoes in."],
      ["They’re hiring at the printworks.","I’ve only just got the ink off."]
    ];
    return seats.slice(1).map((k,i)=>{
      const pair=pairs[(town().night*3+i)%pairs.length];
      return [[seats[i],pair[0]],[k,pair[1]]];
    });
  }
  return {talk,chatter};
})();
