// Optional, shared by the ordinary evenings and Chapter IV. The atlas owns the
// pause, so reading a clue never spends hunt time or opens a second input layer.
const whistle = (() => {
  const spots = {
    start:["Blue cord",23,36.55,"Ropewalk · south side of the drums"],
    signal:["Signal box",32,32.2,"Between the yards · back of the brick office"],
    decide:["Night ledger",32,32.2,"Between the yards · back of the brick office"],
    fire:["Furnace",40,29.3,"Kiln Yard · stand beside the iron grate"],
    press:["Letter slot",28.1,-17.6,"Print works · north end of Market Street"],
    letter:["Ada’s reply",23,36.55,"Ropewalk · south side of the drums"]
  };
  // Destination indices refer to existing doorways. Keep an accepted job
  // through a shift change, then offer at most one paid delivery per date.
  const rounds=[
    [0,"A guest signs for a room he last rented in 1898.","The porter folds the front page and slides it under a locked door."],
    [1,"A woman unties the ribbon. “He remembered the colour.”","The florist wraps yesterday’s roses in the list of names."],
    [3,"The chemist matches the handwriting on a bottle he’s kept for years.","The chemist circles three names. “I filled all three prescriptions today.”"],
    [5,"A waitress puts the letter by a cup of tea and sets a second place.","The cook reads the names aloud. A voice answers from the pantry."],
    [7,"A shirt comes down the line with the same initials as the letter.","The laundry presses the page flat. A second list bleeds through."]
  ];
  const book=()=>story || saveData;
  const stamp=()=>story ? "day"+story.day : "night"+town().night;
  function step(){
    const state=book().whistle;
    if(state?.step==="wait" && state.when!==stamp())return "letter";
    if(state?.step==="done" && state.when!==stamp())return "pickup";
    return state?.step || "start";
  }
  function available(){
    return story ? daily.on() && story.room==="town" && !cab && !bench :
      saveData.ch===4 && !refuge.inside && !cathedral.active;
  }
  function target(){
    if(!available())return null;
    const stage=step(),state=book().whistle;
    let spot=spots[stage];
    if(stage==="pickup")spot=state.branch==="press"?spots.press:spots.signal;
    if(stage==="deliver"){
      const row=rounds[state.stop];
      if(!row)return null;
      const place=cityDoors[row[0]];
      spot=[place.name,place.door.x,place.door.z,"Deliver by hand · "+place.name];
    }
    if(!spot)return null;
    const [name,x,z,where]=spot;
    return {name,x,z,where,kind:"case",c:"#7af4ef"};
  }
  const near=o=>dist(o,p)<=1.65 && clear(p,o,.05,1);
  function goal(){
    const o=target();
    if(!o)return null;
    return {...o,label:o.name,action:"Inspect",extra:true,r:1.65,y:1.85,act:()=>{
      walkTo=null;
      atlas.show(true);
    }};
  }
  // Keep the intention, never coordinates. A resumed round may point to
  // a different door. Replays use the same in-memory book without writing it.
  function follow(on){
    const b=book();
    if(!!b.whistle?.follow===on)return;
    if(on)(b.whistle??={}).follow=true;
    else delete b.whistle.follow;
    if(story)savePlace();
    else keepTown();
  }
  function record(next,branch,pay=0,stop=book().whistle?.stop){
    const follow=book().whistle?.follow && next!=="done" && next!=="wait";
    book().whistle={step:next,branch,when:stamp(),stop};
    if(follow)book().whistle.follow=true;
    // wallet.earn writes the new stage and the payment in the same save.
    if(pay)wallet.earn(pay);
    else if(story)savePlace();
    else keepTown();
  }
  const labels=["Low","Middle","High"], pitch=[220,330,440];
  const pattern=[0,2,1,0];
  function ring(i,delay=0){
    const hz=pitch[i];
    sound.tone(hz,hz*.995,.49,.075,delay,"sine");
    sound.tone(hz*2.7,hz*2.67,.12,.023,delay,"triangle");
  }

  // One physical control for each bell. Reuse the same buttons throughout a
  // sequence so a second tap never lands on a different pitch.
  function openCase(card,close){
    const stage=step(), o=target(), path=book().whistle?.branch;
    const print=path==="press";
    let actions=[];
    const draw=(heading,words,options)=>{
      card.replaceChildren();
      const h=document.createElement("b"),line=document.createElement("p");
      h.textContent=heading;
      line.textContent=words;
      card.append(h,line);
      actions=options.map(([label,fn],i)=>{
        const btn=document.createElement("button");
        btn.textContent=(i+1)+" · "+label;
        btn.onclick=()=>{
          if(card.hidden || actions[i]!==btn)return;
          fn();
        };
        card.append(btn);
        return btn;
      });
      card.scrollTop=0;
      return line;
    };
    const street=[["Back to street",close]];
    function clue(title,words){
      const next=target();
      const options=street.slice();
      if(next && story)options.unshift(["Walk there",()=>{const g=goal();close();walkTo=g}]);
      if (next && !story) options.push(["Mark route",()=>atlas.track(next)]);
      draw(title,words+(next?"\n\n"+next.where:""),options);
    }
    function choose(){
      draw("The third whistle · 1898","Kit’s name is still wet. The ink has soaked through a hundred years of paper. Every line reads PAID TO S. V.\n\nAda’s note says burning his page will break the contract. The printers offer £24 for the book, names and all.",[
        ["Take his page",()=>{record("fire","fire");clue("A page against my ribs","The name keeps turning up on the outside, however I fold it. I need the kiln.")}],
        ["Take the book",()=>{record("press","press");clue("The Gazette","The paper takes tips through the night slot. I can hear a press running already.")}]
      ]);
    }
    if(stage==="done" || stage==="wait"){
      const words=stage==="wait"?"I’ll look under the blue cord after my next shift.":
        print?"Ada cut her brother’s name from the Gazette. Every other name is still there.":"Ada and her brother caught the first bus out. Every morning she sends me a blank postcard.";
      draw("The third whistle",words+(stage==="done"?" A new delivery will be ready after my next shift.":""),street);
    }else if(!o || !near(o)){
      const hints={
        start:"Someone has tied a letter to the southern rope drum. Follow the turquoise envelope and open the map there.",
        signal:"The brass key from Ada’s letter fits a box under three bells. I need to find the back of the office.",
        decide:"Kit’s page is in the book. I can take the page to the kiln or sell the entire ledger.",
        fire:"Ada says burning Kit’s page will break the contract. The furnace is still hot.",
        press:"The Gazette is offering £24 for the ledger. They take tips through the night slot.",
        letter:"There’s a fresh strip of blue cord on the drum. Ada must have written back.",
        pickup:print?"The Gazette has another bundle to deliver.":"The signal box has a letter waiting for me.",
        deliver:print?"I need to get these papers to the right door.":"The name on the letter keeps changing. The address stays the same."
      };
      clue("The third whistle · "+o?.name,hints[stage] || "Follow the turquoise envelope.");
    }else if(!story && (victim || leap || dragging || predator.high || predator.moving || evolution.bats || refuge.lock || predator.snake)){
      draw("The third whistle","I need both hands free and my feet on the ground.",street);
    }else if(stage==="pickup"){
      const stop=((book().whistle.stop??-1)+1)%rounds.length;
      const to=cityDoors[rounds[stop][0]].name;
      draw(print?"The Gazette · £8":"Dead letters · £8",
        (print?"A bundle of tomorrow’s papers. The date is right for once.":"Ada left a bag of undelivered letters. One of them is warm.")+" Deliver to "+to+".",[
          ["Take delivery",()=>{record("deliver",path,0,stop);clue("Signed for","I’ll leave it at the door.")}],
          ["Later",close]
        ]);
    }else if(stage==="deliver"){
      const row=rounds[book().whistle.stop];
      draw(o.name,print?"The string has cut a line across my palm.":"A little of the ink has rubbed off on my hand.",[
        ["Knock twice",()=>{record("done",path,8);clue("Delivered · £8",row[print?2:1])}]
      ]);
    }else if(stage==="start"){
      draw("Under the blue cord","“My brother Kit clocked out on Tuesday. I watched him do it. They keep punching his card at midnight. If you hear the third whistle, please don’t answer it.”\n\nSigned Ada. There’s a brass key sewn into the flap.",[
        ["Take the key",()=>{record("signal");clue("A brass key","A tiny office is stamped on the bow. Three bells hang on its back wall.")}],
        ["Leave it",close]
      ]);
    }else if(stage==="signal"){
      let progress=0;
      const hint="A scratched arrow points backwards. Play the call in reverse.\nCall   LOW  ·  HIGH  ·  MIDDLE  ·  LOW";
      const line=draw("Ropeworks · clocking out",hint,[
        ...labels.map((label,i)=>[label,()=>{
          ring(i);
          if(i!==pattern[pattern.length-1-progress]){
            progress=0;line.textContent=hint+"\nThe latch slipped. Start again from the right.";return;
          }
          progress++;
          if(progress===pattern.length){record("decide");choose();return}
          line.textContent=hint+"\nReply   "+pattern.slice(-progress).reverse().map(k=>labels[k]).join("  ·  ");
        }]),
        ["Hear call",()=>pattern.forEach((key,i)=>ring(key,i*.45))]
      ]);
    }else if(stage==="decide")choose();
    else if(stage==="fire" || stage==="press"){
      draw(print?"The night slot":"Kiln Yard",print?"There’s a hand on the other side of the slot, palm up. Somebody’s been waiting.":"The grate is warm. Someone on the other side is tapping the same four notes.",[
        [print?"Sell for £24":"Burn the page",()=>{
          record("wait",path,print?24:0);
          sound.tone(print?640:134,print?310:55,.43,.075);
          clue(print?"An advance · £24":"The grate goes cold",(print?"The press starts up. I see Kit’s name in the window before I’ve counted the money.":"A man coughs once and asks me what year it is. I tell him which bus to catch.")+" Check the Ropewalk after the next shift.");
        }],
        ["Reconsider",()=>{record("decide");clue("No deal yet","I’ll put the ledger back in the signal box.")}]
      ]);
    }else if(stage==="letter"){
      draw("Ada’s reply",print?"“At least now they believe me. The men who bought every copy missed one. I’ve circled your name on page six.”":"“He’s forgotten how to make tea. He still knows how I take mine. I found this in his pay packet. Take it.”",[
        [print?"Keep the clipping":"Accept £12",()=>{record("done",path,print?0:12);clue("The third whistle · End",print?"A new line appears below my name. SHIFT PENDING. The printers offer me a paper round tomorrow.":"The envelope smells of tea and coal smoke. No whistle sounds tonight. Ada left a key for the dead letter round tomorrow.")}]
      ]);
    }
    return i=>actions[i]?.onclick();
  }
  return {target,goal,near,available,openCase,follow};
})();
