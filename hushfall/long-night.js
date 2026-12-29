// The cursor follows scenes, not the calendar. A missed lead, a funeral or a
// postponed memory leaves the next scene intact. Only a paid shift advances it.
const longNight = (() => {
  const starts = [13,17,23,30,37,43], ends = [13,19,25,34,39,47];
  const lessons = {19:"Pulse",25:"Jaguar",32:"Slip",34:"Bound",39:"Calm",45:"Blackout",47:"Wall climb"};
  const leads = [
    ["A dent in the lining","Something round knocks against my keys. The last time I heard that sound she was counting out a tip.","Unpick the seam","A brass fare. The grooves on the edge fit the lines in my hand.","Check the carriage ledger","One ticket outstanding. The number matches the lump sewn into my coat."],
    ["Number sixty-four","The last lamp burns blue. Somebody’s tied a strip of paper around its post.","Read the strip","T. Ashby. Sixty-four lights, signed for in a hand black with soot.","Open the gas bill","A drawing of a long brass hook beside a row of sixty-four ticks."],
    ["A loose cuff","A length of black velvet hangs from my sleeve. I don’t own anything velvet.","Follow the stitch","A laundry mark under the hem. A. Marlow, alterations.","Turn over the tailor’s receipt","A sample of black velvet. One end has been torn away."],
    ["The Alhambra","Someone’s pasted a new poster over an old one. Rain has lifted a corner.","Peel it back","A man in evening dress. Someone has crossed out his face and written REYES in pencil.","Read the theatre column","The last performance. The review cuts off in the middle of a sentence."],
    ["The dispensary","The old medicine chest smells of carbolic. There’s a false bottom under the bottles.","Lift the board","A night nurse’s list. Sister Okoye counted the living twice.","Collect the misdirected parcel","The infirmary stamp splits under my thumb. There are names inside, ruled in red."],
    ["The stopped clock","Every clock on this street reads eleven minutes past two. There’s a fine line round the face of mine.","Unscrew the face","E. Lind scratched his name on the back. Beneath it, the shape of a bell.","Read the repair slip","The clockmaker charged nothing. In the space for payment he drew a tongue of iron."]
  ];
  // A choice made here can change the next hunt, wages or a later encounter.
  const street = {
    14:["The late edition","The carriage from my dream is in a woodcut on the back page. A paper girl needs help with her last round.","Take the hill · £6","The top house gets two copies. One goes straight into a locked room.",6],
    15:["Low tide","The dock gate is open. A man mending nets offers me the key to the night gate if I’ll cover his tea break.","Keep watch","A single set of wet footprints leads out of the water. I pocket the key.","harbour"],
    18:["Behind the shutters","Three heartbeats above a boarded shop. A fourth starts when I tap the glass.","Leave food · £3","Someone takes the bag before I turn the corner.","food"],
    20:["The latch","A neighbour has chalked a line across her door. It breaks every night while she sleeps.","Check the hinges","The door opens outwards. Whoever breaks that line is leaving.","latch"],
    21:["The terrace","Washing hangs between the houses. A girl asks me to hold the ladder while she untangles a sheet.","Hold it steady","Behind the sheet, a row of back doors. She shows me the quiet way through.","terrace"],
    22:["Two suppers","A man carries two hot meals to a house with one name on the bell. I hear the bolt slide twice.","Listen at the step","“You’re safe here, Mum. He can’t see this window from the road.” I back away.","secret"],
    24:["Over the shop","A chimney sweep left his tools on the tiles. He’ll pay for their return.","Fetch the bag · £8","From up here I can see a grey coat hanging in a window. The sleeves move.",8],
    26:["Across the road","The woman in grey walks three steps behind a stranger. When I cross, she looks straight at me and smiles.","Warn the stranger","I shout. The stranger turns. Her coat folds into the space between two railings.","warning","Follow her","She waits until I’m close enough to smell the rain on her collar. Then I’m holding empty air."],
    27:["The spare key","A key arrives in an envelope marked IF I DON’T COME BACK. No return address.","Try the lock downstairs","It turns. Inside, a photograph of my own front door, taken this morning.","key"],
    28:["Closing time","The market traders need an extra pair of hands rolling the wet canvas.","Help close · £9","The last stall sells theatre costumes. One is still warm.",9],
    29:["A wrong note","A busker plays the same three bars, stops and apologises to the empty pavement.","Ask who taught him","“Old stagehand. Said the curtain never came down.”","music"],
    31:["The day shift","“Funny. I’ve never seen you in daylight. Come for breakfast?”","Tell the truth","“Then I’ll come round after dark. Don’t lock me out.”","breakfast","Blame the rota","I’m shown a photograph of the sunrise instead."],
    33:["The blue envelope","Two neighbours leave letters for each other under the same stone. Tonight one asks me to deliver hers.","Take it unopened","He reads it twice and gets his good shoes out.","letter","Read it","Two train tickets. Only one is dated."],
    35:["Flowers at the lock","White flowers snag on the canal gate. Each stem has a hospital number tied to it.","Fish one out","The paper is dry. The number is still being written.","canal"],
    36:["Visiting hours","A retired porter asks me to help sort the infirmary’s lost property.","Sort the coats · £7","Every pocket contains the same little bar of yellow soap.",7],
    38:["Someone on the stairs","A neighbour is shaking so hard he can’t get his key into the lock. “She knows my name.”","Use Calm","His hands steady. “She asked if you still dream.”","steady","Sit with him","We count the stairs until his hands stop shaking."],
    41:["Eleven past two","The kitchen clock has stopped. Outside, a clock chimes once and stops halfway through the second stroke.","Change the battery","The old battery compartment is full of tiny brass teeth.","teeth"],
    44:["Lights out","The laundry takes in a night shift by candlelight. They need someone who can work in the dark.","Fold sheets · £10","On the last sheet a soot-black handprint opens into five long feathers.",10],
    46:["An ordinary evening","Mrs Okafor has set out tea on the landing. “Sit with me. You’re always on the way somewhere.”","Stay for tea","For an hour I listen to the pipes and the boats and the sound of someone not being afraid of me.","tea"],
    48:["From above","From the roof I can pick out every street I’ve walked. I have the whole night to myself.","Mark a safe way home","I trace a path between the chimney pots. For once I know where I am.","roof"],
    49:["At my door","She knocks like a neighbour. “Sabine Vey,” she says. “I thought you ought to hear it from me. Tomorrow, come and find me where the bells are.”","Ask why me","“You kept looking back.” She leaves the door open behind her.","invited","Say nothing","“You’ll know the way.” Her footsteps carry on long after she’s gone."]
  };
  const state = () => saveData.longNight ??= {
    scene: saveData.recalled===3 || echoes.count>=6 ? 50 : echoes.count ? ends[echoes.count-1]+1 : 12,
    flags:{}, used:{}
  };
  function used(name) {
    if(!cathedral.active && saveData.longNight) state().used[name]=true;
    firstUse.start(name);
  }
  function card(n) {
    const f=state().flags, missing=town().missing;
    if(n===40) return missing.length ?
      ["A family photograph","“You were working the night "+missing[0]+" disappeared.” A hand pushes a photograph across the counter. “Look at it before you answer.”","Give a statement","They write down every word. I leave my real address.","statement","Deny it","A pencil circles my face in the window behind them."] :
      ["The way back","A bundle of notes waits at my door. Each describes waking up in the street and finding a pulse. The last says THANK YOU FOR STOPPING.","Leave a reply","I write where to find me if it happens again.","statement"];
    const extras={
      18:f.harbour?"The gate key fits the shutter lock. ":"",
      22:f.latch?"The chalk has broken again. ":"",
      27:f.warning?"It’s the stranger’s handwriting. ":"",
      33:f.breakfast?"My breakfast guest points out the hiding place. ":"",
      38:f.food?"It’s the man from the boarded shop. ":"",
      46:f.statement?"There’s a thank-you card under my cup. ":"",
      49:f.tea?"There are still two cups on the landing. ":""
    };
    const row=street[n].slice();
    row[1]=(extras[n]||"")+row[1];
    return row;
  }
  // Physical discoveries survive a failed attempt, never moving the story clock.
  function explore() {
    const s=saveData.longNight;
    if(!s || s.lead || s.step || s.scene>=48 || !p.crouch) return;
    const i=echoes.count;
    const found=i===1 && nearLamps.some(l=>hypot(l.x-p.x,l.y-p.z)<1.8) ? "T. Ashby · A name cut into the lamp post" :
      i===2 && dist(p,storefronts.tailor.door)<2 ? "A. Marlow · A black ribbon under the sill" :
      i===3 && p.x>86 && p.x<92 && Math.abs(p.z)<6 ? "Alhambra · The playbill caught on a stall" :
      i===4 && p.x>98 && Math.abs(p.z-11)<3 ? "Sister Okoye · A ward tag on the lock" :
      i===5 && dist(p,home)<2 ? "E. Lind · A watch in the letterbox" : "";
    if(found){s.lead=true;s.discovery=found;notify(found);keepTown()}
  }
  function offer() {
    if(story.ending || story.recalled===3 || story.lastMemory===town().night || story.leftAt===town().night) return false;
    const s=state(), n=s.scene, i=echoes.count;
    if(n>=50) return false;
    const finish=()=>{story.leftAt=town().night;humanity.finish()};
    const advance=()=>{s.scene++;finish()};
    if(s.afterDiscovery && s.step){
      const lines=[
        "", "I hear the upstairs family laying the table. One heartbeat is missing. The little chair is folded away.",
        "There’s a dusty handprint on my roof. The fingers are as long as mine when I climb.",
        "A stagehand swears he saw me in two doorways at once. He’s put my name on the guest list.",
        "The lock keeper has saved every number from the flowers. We match them to the ward book.",
        "The kitchen light has gone. When I unscrew the bulb, there’s a feather sealed inside the glass."
      ];
      panel("An evening of my own",lines[i],[
        ["Write it down",()=>{s.flags["note"+i]=true;delete s.afterDiscovery;finish()}],
        ["Leave it alone",()=>{delete s.afterDiscovery;finish()}]]);
      return true;
    }
    if(lessons[n]) {
      const name=lessons[n];
      const resume=()=>echoes.resume(s.step);
      const exercise={
        Pulse:["A wall divides me from three people. I close my eyes.","Listen through it","Three hearts answer in turn. One has a tiny extra beat."],
        Jaguar:["The drainpipe ends below the roof.","Climb the last yard","My feet find the bricks without looking."],
        Slip:["There’s a strip of darkness between the bins.","Step into shadow","I come out behind the bins without crossing the pavement."],
        Bound:["A gutter divides the two roofs.","Leap across","I land two strides beyond the gap."],
        Calm:["A frightened dog pulls against its lead.","Slow its heart","The lead falls slack."],
        Blackout:["One light still burns by the stage door.","Snuff the lamp","The filament goes black."],
        "Wall climb":["A sheer wall of damp brick. No ladder.","Take hold","My hands find purchase in the mortar."]
      }[name];
      if(!s.used[name]) {
        panel(name+" · Rehearse the memory",exercise[0],[[exercise[1],()=>{
          sound.heart(.8,0);s.used[name]=true;
          panel(name,exercise[2],[["Follow the memory",resume],["Later",finish]]);
        }],["Try it on the street",finish]]);
        return true;
      }
      panel("The memory returns","When I used "+name+" I felt the rest of that night coming back. I can pick up where I left off.",[
        ["Go back in",resume],["Another night",finish]]);
      return true;
    }
    if(n===starts[i]-1 || n===starts[i]) {
      const [title,body,act,result,alt,evidence]=leads[i];
      const source=townsfolk.findIndex(a=>a.name===echoes.source);
      const ally=humanity.record().relations[echoes.source]==="ally" && !town().missing.includes(echoes.source);
      const close=source>=0 && story.trust?.[source]>=5 && !town().missing.includes(echoes.source);
      // A lead found on the street lets the player investigate immediately.
      // Keep the very first memory and the finale anchored.
      if(n===starts[i]-1 && i>0 && s.discovery){
        panel("A thread in the lining",s.discovery+". The metal has started to warm against my ribs.",[
          ["Follow the lead",()=>{s.afterDiscovery=true;echoes.offer()}],["Keep tonight for myself",()=>{delete s.discovery;delete s.afterDiscovery;offer()}]]);
      } else if(n===starts[i]-1 && street[n]) {
        const [who,line,ask,answer,flag,skip,other]=card(n);
        panel(who,line,[[ask,()=>{
          s.flags[flag]=true;
          panel(title,answer+" "+body,[[act,()=>{s.lead=true;panel(title,result,[["Keep it",advance]])}],["Leave it",advance]]);
        }],[skip||"Walk on",()=>other?panel(who,other,[["Go on",advance]]):advance()]]);
      } else if(n===starts[i]-1){
        panel(title,body,[[act,()=>{s.lead=true;panel(title,result,[["Keep it",advance]])}],["Walk on",advance]]);
      } else if(s.lead || story.echoSource || ally || close) return echoes.offer();
      else {
        const hint=s.hint===i;
        s.hint=i;
        panel(hint?title:"Something I missed",hint?"Someone has left a second lead at the side door.":body+" I could go back before the trail goes cold.",[
          [hint?alt:act,()=>{s.lead=true;panel(title,hint?evidence:result,[["Look in my coat",()=>echoes.offer()]])}],
          ["Leave it for now",finish]]);
      }
      return true;
    }
    const [title,body,yes,reply,effect,no,other]=card(n);
    panel(title,body,[[yes,()=>{
      if(typeof effect==="number") wallet.earn(effect);
      else {
        if(effect==="food" && !wallet.pay(3)) return panel(title,"I haven’t enough for supper.",[["Walk on",advance]]);
        s.flags[effect]=true;
        humanity.record().score=Math.min(100,humanity.record().score+1);
      }
      panel(title,reply,[["Head out",advance]]);
    }],[no||"Walk on",()=>other?panel(title,other,[["Head out",advance]]):advance()]]);
    return true;
  }
  function pause(step,name) {
    const s=state();
    s.step=step;
    s.scene=Number(Object.keys(lessons).find(k=>lessons[k]===name))-1;
    story.lastMemory=town().night;
    story.echoStep=0;
    room("bar");
    panel("Back at the side door","The street comes back in pieces. I still know how to use "+name+". The rest is just out of reach.",[["Go hunting",humanity.finish]]);
  }
  function complete(i){
    const s=state();
    s.scene=ends[i]+1;
    delete s.step;
    delete s.lead;
    delete s.discovery;
  }
  return {offer,explore,used,pause,complete,state};
})();
