/* FAIA: THE LEGEND OF LOST TREASURE
   Three.js procedural 3D adventure prototype designed for GitHub Pages.
   Controls: left virtual joystick, right action buttons, keyboard WASD/arrows + Space/J/K/E.
*/
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LEVELS = [
    ["Hutan Misterius","Awal Petualangan","Berjalan melewati hutan dan temukan peti harta karun."],
    ["Hutan Misterius","Hutan Berbisik","Kumpulkan 5 koin emas dan temukan kunci."],
    ["Hutan Misterius","Sungai Berbahaya","Lewati sungai dan kumpulkan kristal."],
    ["Hutan Misterius","Gua Kelelawar","Kalahkan penjaga gua dan temukan peti."],
    ["Hutan Misterius","Kuil Hutan","Hadapi penjaga hutan dan temukan peta."],
    ["Gurun Pasir","Gurun Matahari","Jelajahi bukit pasir dan temukan oasis."],
    ["Gurun Pasir","Oasis Tersembunyi","Ambil energi ajaib di oasis."],
    ["Gurun Pasir","Piramida Kuno","Temukan tiga simbol rahasia."],
    ["Gurun Pasir","Makam Rahasia","Hadapi penjaga batu."],
    ["Gurun Pasir","Raja Gurun","Kalahkan boss Raja Gurun."],
    ["Pegunungan Es","Lembah Salju","Temukan jalan melewati lembah salju."],
    ["Pegunungan Es","Hutan Es","Kalahkan monster salju."],
    ["Pegunungan Es","Gua Kristal","Kumpulkan kristal ajaib."],
    ["Pegunungan Es","Jembatan Awan","Lewati jembatan dan kumpulkan bintang."],
    ["Pegunungan Es","Naga Es","Hadapi Naga Es."],
    ["Lautan Misterius","Pantai Rahasia","Temukan pintu menuju bawah laut."],
    ["Lautan Misterius","Terumbu Karang","Kumpulkan mutiara ajaib."],
    ["Lautan Misterius","Kota Bawah Laut","Aktifkan tiga batu cahaya."],
    ["Lautan Misterius","Istana Tenggelam","Hadapi monster laut."],
    ["Lautan Misterius","Penjaga Samudra","Kalahkan Penjaga Samudra."],
    ["Kerajaan Harta Karun","Pulau Langit","Jelajahi pulau terapung."],
    ["Kerajaan Harta Karun","Hutan Ajaib","Kumpulkan tiga kristal pelangi."],
    ["Kerajaan Harta Karun","Benteng Kegelapan","Temukan tiga kunci rahasia."],
    ["Kerajaan Harta Karun","Gerbang Legenda","Hadapi penjaga gerbang."],
    ["Kerajaan Harta Karun","Harta Karun Legendaris","Temukan harta karun legendaris!"]
  ];
  const WORLD_COLORS = [0x4d9c59,0xd6a64c,0xa9d8e8,0x258eaa,0x8c73ce];
  const SAVE_KEY = "faiaTreasureSaveV1";
  const defaultSave = () => ({unlocked:1, completed:[], coins:0, gems:0, xp:0, health:100, energy:100, weaponLevel:1, weapons:["Pedang Kayu Ajaib"], settings:{music:.25,sfx:.65,vibration:true,quality:"medium"}});
  let save = loadSave();
  function loadSave(){ try { return {...defaultSave(), ...JSON.parse(localStorage.getItem(SAVE_KEY)||"{}")}; } catch(e){ return defaultSave(); } }
  function persist(){ localStorage.setItem(SAVE_KEY, JSON.stringify(save)); updateHud(); }
  let scene, camera, renderer, clock, player, worldGroup, items=[], enemies=[], particles=[], keys={}, running=false, paused=false;
  let currentLevel=1, missionDone=false, levelProgress=0, joystick={x:0,y:0,active:false}, lastToast=0, audioCtx=null, musicTimer=null;
  let health=100, energy=100, coinsThisLevel=0, gemsThisLevel=0, enemyHitCooldown=0;
  const worldBounds=22;

  function init3D(){
    const canvas=$("game-canvas");
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, save.settings.quality==="high"?1.7:save.settings.quality==="low"?1:1.35));
    renderer.setSize(window.innerWidth,window.innerHeight);
    renderer.shadowMap.enabled=save.settings.quality!=="low";
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    scene=new THREE.Scene();
    scene.background=new THREE.Color(0x91d8ef);
    scene.fog=new THREE.Fog(0x91d8ef,30,78);
    camera=new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,.1,150);
    camera.position.set(0,7,12);
    clock=new THREE.Clock();
    const hemi=new THREE.HemisphereLight(0xdff6ff,0x52643b,2.0); scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xfff1ce,2.4); sun.position.set(-8,18,10); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-30; sun.shadow.camera.right=30; sun.shadow.camera.top=30; sun.shadow.camera.bottom=-30; scene.add(sun);
    makePlayer();
    buildWorld(1);
    window.addEventListener("resize",resize);
    animate();
  }
  function mat(color,rough=.85,metal=0){ return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal}); }
  function box(w,h,d,material,x=0,y=0,z=0){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m; }
  function sphere(r,material,x=0,y=0,z=0){ const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),material); m.position.set(x,y,z); m.castShadow=true; return m; }
  function makePlayer(){
    player=new THREE.Group();
    const skin=mat(0xffc99f), dress=mat(0x35a879), dark=mat(0x3a2940), hair=mat(0x35283b), shoe=mat(0x533d36), scarf=mat(0x4aaf8c);
    const body=new THREE.Group();
    body.add(new THREE.Mesh(new THREE.CapsuleGeometry(.43,.65,4,8),dress)); body.children[0].position.y=1.25;
    const head=sphere(.43,skin,0,2.05,0); body.add(head);
    const hairCap=sphere(.45,hair,0,2.26,-.06); hairCap.scale.set(1,.55,1); body.add(hairCap);
    const hood=sphere(.49,scarf,0,2.14,-.16); hood.scale.set(1.08,1.08,.72); body.add(hood);
    const face=sphere(.34,skin,0,2.02,.18); face.scale.set(1,.9,.5); body.add(face);
    const eyeMat=mat(0x2b2532);
    body.add(sphere(.035,eyeMat,-.13,2.08,.34)); body.add(sphere(.035,eyeMat,.13,2.08,.34));
    const smile=new THREE.Mesh(new THREE.TorusGeometry(.08,.012,6,12,Math.PI),mat(0x9c4c53)); smile.position.set(0,1.91,.34); body.add(smile);
    const scarfTail=box(.18,.65,.12,scarf,.28,1.52,-.35); scarfTail.rotation.z=-.18; body.add(scarfTail);
    const armL=new THREE.Group(), armR=new THREE.Group();
    const armGeo=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.42,3,6),dress);
    const a1=armGeo.clone(); a1.position.set(-.48,1.35,0); a1.rotation.z=-.25; body.add(a1);
    const a2=armGeo.clone(); a2.position.set(.48,1.35,0); a2.rotation.z=.25; body.add(a2);
    const legMat=mat(0x435b9c);
    body.add(new THREE.Mesh(new THREE.CapsuleGeometry(.14,.42,3,6),legMat)).position.set(-.2,.48,0);
    body.add(new THREE.Mesh(new THREE.CapsuleGeometry(.14,.42,3,6),legMat)).position.set(.2,.48,0);
    body.add(box(.28,.14,.42,shoe,-.2,.19,.08)); body.add(box(.28,.14,.42,shoe,.2,.19,.08));
    player.add(body); player.userData.body=body; player.userData.arms=[a1,a2]; player.userData.weapon=null;
    player.position.set(0,0,8); scene.add(player);
  }
  function clearGroup(group){ while(group.children.length){ const c=group.children.pop(); c.traverse?.(o=>{if(o.geometry)o.geometry.dispose();}); } }
  function buildWorld(level){
    if(worldGroup){ scene.remove(worldGroup); worldGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();}); }
    worldGroup=new THREE.Group(); scene.add(worldGroup); items=[]; enemies=[]; particles=[];
    const worldIndex=Math.floor((level-1)/5), groundColor=WORLD_COLORS[worldIndex];
    scene.background=new THREE.Color([0x91d8ef,0xf4c77a,0xb9e4ef,0x6dc9d5,0xb5a0ec][worldIndex]);
    scene.fog.color.copy(scene.background); scene.fog.near=28; scene.fog.far=80;
    const ground=box(90,.7,90,mat(groundColor),0,-.45,0); worldGroup.add(ground);
    const path=box(8,.05,58,mat([0x9b875d,0xc4a16a,0xcbd7d7,0x6aa9b4,0x9279b4][worldIndex]),0,-.05,0); worldGroup.add(path);
    // Procedural scenic props: trees, rocks, crystals, ruins and distant hills.
    for(let i=0;i<42;i++){
      const x=(Math.random()-.5)*62, z=(Math.random()-.5)*62;
      if(Math.abs(x)<6 && Math.abs(z)<25) continue;
      if(worldIndex===0 || worldIndex===4){
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2,7),mat(0x76503a)); trunk.position.set(x,1,z); worldGroup.add(trunk);
        const crown=sphere(1.15,mat(worldIndex===0?0x2e8b57:0x5c8b60),x,2.35,z); crown.scale.set(1.15,1,.95); worldGroup.add(crown);
      } else if(worldIndex===1){
        const rock=sphere(1.25,mat(0xc28e45),x,.45,z); rock.scale.set(1.3,.7,1); worldGroup.add(rock);
        const cactus=box(.35,1.5,.35,mat(0x4e9256),x, .75,z); worldGroup.add(cactus);
      } else if(worldIndex===2){
        const snow=sphere(1.5,mat(0xe9f5f7),x,.6,z); snow.scale.set(1.4,.8,1); worldGroup.add(snow);
        const pine=box(.5,2.8,.5,mat(0x477a75),x,1.4,z); worldGroup.add(pine);
      } else {
        const coral=sphere(1.1,mat(0x4fb8b0),x,.5,z); coral.scale.set(.7,1.2,.8); worldGroup.add(coral);
        const pillar=box(.45,2.8,.45,mat(0x9ad8d2),x,1.4,z); worldGroup.add(pillar);
      }
    }
    // stepping stones
    for(let i=0;i<8;i++){ const stone=sphere(.85,mat(0x8d9b9a),Math.sin(i*1.8)*5,.05,-5-i*2.8); stone.scale.set(1.4,.25,1); worldGroup.add(stone); }
    // Treasure chest at end of trail
    const chest=new THREE.Group();
    chest.add(box(1.7,.85,1.15,mat(0x9b542d),0,.48,0));
    chest.add(box(1.76,.22,1.2,mat(0xe4ae43),0,.88,0));
    chest.add(box(.2,.4,.12,mat(0xffe38a),0,.65,.61));
    chest.position.set(0,0,-17); chest.userData.kind="chest"; worldGroup.add(chest);
    items.push({mesh:chest,type:"chest",taken:false});
    // Collectible coins and gems
    const count=6+Math.min(6,Math.floor(level/4));
    for(let i=0;i<count;i++){
      const isGem=i%3===0;
      const obj=isGem?new THREE.Mesh(new THREE.OctahedronGeometry(.48),mat(0x68f2ed,.25,.25)):new THREE.Mesh(new THREE.TorusGeometry(.35,.12,8,16),mat(0xffd34e,.35,.35));
      obj.position.set((Math.random()-.5)*9,.9,-1-i*2.1); obj.castShadow=true; worldGroup.add(obj);
      items.push({mesh:obj,type:isGem?"gem":"coin",taken:false});
    }
    // One healing pickup and energy pickup
    const heart=sphere(.38,mat(0xff6c91),-3,.8,-8); worldGroup.add(heart); items.push({mesh:heart,type:"heart",taken:false});
    const energy=sphere(.38,mat(0x79caff),3,.8,-11); worldGroup.add(energy); items.push({mesh:energy,type:"energy",taken:false});
    // Friendly-looking fantasy enemies, progressively stronger.
    const enemyCount=level%5===0?3:2;
    for(let i=0;i<enemyCount;i++) makeEnemy((i%2?3.5:-3.5),0,-7-i*4,level%5===0 && i===0);
    player.position.set(0,0,9);
    levelProgress=0; missionDone=false; health=save.health||100; energy=save.energy||100; coinsThisLevel=0; gemsThisLevel=0;
    $("mission-text").textContent=LEVELS[level-1][2];
    updateHud();
  }
  function makeEnemy(x,y,z,boss=false){
    const g=new THREE.Group(), color=boss?0x9c5cc7:([0x7dbe6d,0xc58b53,0x83a7b5,0x4a9eae,0x9568bc][Math.floor((currentLevel-1)/5)]);
    const body=sphere(boss?.82:.58,mat(color),0,.75,0); body.scale.set(1,1.05,.9); g.add(body);
    const eye=mat(0x2c2131);
    g.add(sphere(.09,eye,-.2,.9,.48)); g.add(sphere(.09,eye,.2,.9,.48));
    const hornL=sphere(.17,mat(0xf2d48d),-.38,1.35,0); hornL.scale.set(.5,1.5,.5); g.add(hornL);
    const hornR=hornL.clone(); hornR.position.x=.38; g.add(hornR);
    g.position.set(x,y,z); g.userData={boss,hp:boss?4:2,baseX:x,phase:Math.random()*6,alive:true,hitFlash:0};
    worldGroup.add(g); enemies.push(g);
  }
  function spawnParticles(pos,color=0xffe28b,count=10){
    for(let i=0;i<count;i++){
      const p=new THREE.Mesh(new THREE.SphereGeometry(.07,6,6),new THREE.MeshBasicMaterial({color,transparent:true}));
      p.position.copy(pos); p.userData={vel:new THREE.Vector3((Math.random()-.5)*4,Math.random()*4,(Math.random()-.5)*4),life:.65};
      scene.add(p); particles.push(p);
    }
  }
  function toast(message){ const t=$("toast"); t.textContent=message; t.classList.add("show"); lastToast=1.8; }
  function vibrate(pattern=25){ if(save.settings.vibration && navigator.vibrate) navigator.vibrate(pattern); }
  function ensureAudio(){ if(!audioCtx){ const A=window.AudioContext||window.webkitAudioContext; if(A) audioCtx=new A(); } if(audioCtx?.state==="suspended") audioCtx.resume(); }
  function beep(freq=550,duration=.09,type="sine",volume=null){
    ensureAudio(); if(!audioCtx)return;
    const osc=audioCtx.createOscillator(), gain=audioCtx.createGain(); osc.type=type; osc.frequency.value=freq;
    gain.gain.value=volume??Number(save.settings.sfx); gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime+duration);
  }
  function playMusicNote(){ if(!running||paused||!audioCtx)return; const notes=[261.6,329.6,392,523.2,392,329.6]; beep(notes[Math.floor(Math.random()*notes.length)],.22,"sine",Number(save.settings.music)*.12); }
  function startMusic(){ ensureAudio(); clearInterval(musicTimer); musicTimer=setInterval(playMusicNote,650); }
  function updateHud(){
    $("hud-level").textContent="LEVEL "+currentLevel;
    $("hud-world").textContent="DUNIA "+(Math.floor((currentLevel-1)/5)+1)+" · "+LEVELS[currentLevel-1][0].toUpperCase();
    $("health-value").textContent=Math.max(0,Math.round(health));
    $("energy-value").textContent=Math.round(energy);
    $("coin-value").textContent=save.coins;
    $("gem-value").textContent=save.gems;
    $("level-progress").style.width=(levelProgress*100)+"%";
  }
  function collect(item){
    if(item.taken)return; item.taken=true; item.mesh.visible=false;
    if(item.type==="coin"){ save.coins++; coinsThisLevel++; toast("+1 KOIN EMAS!"); beep(880,.12,"triangle"); }
    if(item.type==="gem"){ save.gems++; gemsThisLevel++; energy=Math.min(100,energy+12); toast("+1 KRISTAL AJAIB!"); beep(1040,.18,"sine"); }
    if(item.type==="heart"){ health=Math.min(100,health+30); toast("TENAGA FAIA BERTAMBAH!"); beep(660,.2); }
    if(item.type==="energy"){ energy=Math.min(100,energy+35); toast("ENERGI SIHIR BERTAMBAH!"); beep(740,.2); }
    spawnParticles(item.mesh.position,item.type==="gem"?0x7cfaff:0xffd45d,8); vibrate(18); persist();
    levelProgress=Math.min(.85,levelProgress+.1); updateHud();
  }
  function interact(){
    let nearest=null,dist=3.1;
    for(const it of items){ if(it.taken)continue; const d=player.position.distanceTo(it.mesh.position); if(d<dist){nearest=it;dist=d;} }
    if(nearest){ if(nearest.type==="chest"){ finishLevel(); } else collect(nearest); }
    else { toast("Dekati benda atau peti untuk mengambilnya!"); }
  }
  function attack(magic=false){
    if(!running||paused)return;
    if(magic){ if(energy<18){toast("Energi sihir belum cukup!");beep(180,.15);return;} energy-=18; }
    else if(energy<4){toast("FAIA perlu istirahat sebentar!");return;} else energy-=4;
    let hit=false;
    for(const e of enemies){ if(!e.userData.alive)continue; const d=player.position.distanceTo(e.position); if(d<(magic?8:3.2)){ e.userData.hp-=magic?2:1; e.userData.hitFlash=.22; hit=true; spawnParticles(e.position,magic?0xb98aff:0xffd18a,magic?16:8); if(e.userData.hp<=0){ e.userData.alive=false; e.visible=false; save.xp+=e.userData.boss?60:20; toast(e.userData.boss?"BOSS BERHASIL DIKALAHKAN!":"MONSTER BERUBAH JADI CAHAYA!"); save.coins+=e.userData.boss?25:5; vibrate([25,35,25]); } } }
    if(!hit) toast(magic?"Sihir meluncur!":"Ayunan pedang!");
    beep(magic?690:260,.14,magic?"sine":"sawtooth"); updateHud(); persist();
  }
  function finishLevel(){
    if(missionDone)return;
    missionDone=true; levelProgress=1; save.completed=[...new Set([...save.completed,currentLevel])];
    save.unlocked=Math.max(save.unlocked,Math.min(25,currentLevel+1));
    const reward=50+currentLevel*5; save.coins+=reward; save.xp+=100; save.health=Math.max(60,health); save.energy=Math.max(40,energy); persist();
    $("result-title").textContent=currentLevel===25?"HARTA KARUN DITEMUKAN!":"MISI BERHASIL!";
    $("result-message").textContent=currentLevel===25?"Luar biasa, FAIA! Kamu menemukan harta karun legendaris dan menyelamatkan lima dunia!":"Hebat sekali, FAIA! Kamu menyelesaikan "+LEVELS[currentLevel-1][1]+".";
    $("reward-coins").textContent=reward; $("reward-xp").textContent="100";
    $("next-level-button").textContent=currentLevel===25?"MAIN LAGI":"LANJUT KE LEVEL "+Math.min(25,currentLevel+1);
    $("result-screen").classList.remove("hidden"); $("hud").classList.add("hidden");
    beep(880,.4,"sine"); setTimeout(()=>beep(1100,.5,"sine"),180); vibrate([40,60,40]);
  }
  function startLevel(level){
    currentLevel=clamp(level,1,25); running=true; paused=false; document.body.classList.add("playing");
    hideScreens(); $("hud").classList.remove("hidden"); buildWorld(currentLevel); startMusic(); clock.getDelta();
    toast("Ayo, FAIA! "+LEVELS[currentLevel-1][1]); 
  }
  function hideScreens(){ ["title-screen","level-screen","inventory-screen","settings-screen","pause-screen","result-screen"].forEach(id=>$(id).classList.add("hidden")); }
  function showLevels(){ paused=true; $("hud").classList.add("hidden"); $("pause-screen").classList.add("hidden"); $("level-screen").classList.remove("hidden"); renderLevelGrid(); }
  function renderLevelGrid(){
    const grid=$("level-grid"); grid.innerHTML="";
    for(let i=1;i<=25;i++){ const b=document.createElement("button"); b.className="level-tile"+(i>save.unlocked?" locked":"")+(i===currentLevel?" current":""); b.innerHTML=(i>save.unlocked?"🔒":i<=save.completed.length?"⭐":"")+` ${i}<small>${LEVELS[i-1][1]}</small>`; b.disabled=i>save.unlocked; b.addEventListener("click",()=>startLevel(i)); grid.appendChild(b); }
  }
  function showInventory(){
    $("hud").classList.add("hidden"); $("inventory-screen").classList.remove("hidden");
    $("inventory-stats").innerHTML=`<span>🪙 ${save.coins} koin</span><span>💎 ${save.gems} kristal</span><span>⭐ ${save.xp} XP</span>`;
    $("inventory-items").innerHTML=`<div class="inventory-item">⚔️ <strong>${save.weapons[0]}</strong>Level ${save.weaponLevel}</div><div class="inventory-item">🛡️ <strong>Perisai Cahaya</strong>Perlindungan dasar</div><div class="inventory-item">✨ <strong>Energi Sihir</strong>Serangan jarak jauh</div><div class="inventory-item">🎒 <strong>Ransel Petualang</strong>Menyimpan temuan FAIA</div>`;
  }
  function upgrade(){ if(save.coins<30){toast("Koin belum cukup. Ayo cari koin!");return;} save.coins-=30; save.weaponLevel++; save.weapons[0]=save.weaponLevel>=3?"Pedang Kristal":"Pedang Kayu Ajaib"; persist(); showInventory(); beep(920,.25); }
  function pauseGame(){ if(!running)return; paused=true; $("pause-screen").classList.remove("hidden"); $("hud").classList.add("hidden"); }
  function resumeGame(){ paused=false; $("pause-screen").classList.add("hidden"); $("hud").classList.remove("hidden"); }
  function resize(){ if(!renderer)return; camera.aspect=window.innerWidth/window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth,window.innerHeight); renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,save.settings.quality==="high"?1.7:save.settings.quality==="low"?1:1.35)); }
  function updatePlayer(dt){
    if(!running||paused||missionDone)return;
    const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joystick.y;
    const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joystick.x;
    const v=new THREE.Vector3(side,0,-forward);
    if(v.lengthSq()>1)v.normalize();
    const moving=v.lengthSq()>.01;
    if(moving){
      player.position.x+=v.x*7*dt; player.position.z+=v.z*7*dt;
      player.position.x=clamp(player.position.x,-worldBounds,worldBounds); player.position.z=clamp(player.position.z,-worldBounds,worldBounds);
      player.rotation.y=Math.atan2(v.x,v.z);
      player.userData.body.position.y=.05+Math.abs(Math.sin(performance.now()*.012))*.08;
      player.userData.arms[0].rotation.x=Math.sin(performance.now()*.012)*.5;
      player.userData.arms[1].rotation.x=-Math.sin(performance.now()*.012)*.5;
    } else { player.userData.body.position.y=0; player.userData.arms.forEach(a=>a.rotation.x=0); }
    // Simple jump arc
    if(player.userData.jump){ player.userData.jumpT+=dt; const t=player.userData.jumpT; player.position.y=Math.max(0,Math.sin(Math.min(1,t/.62)*Math.PI)*1.6); if(t>.62){player.position.y=0;player.userData.jump=false;} }
    // Collect nearby pickups automatically, chest needs interact button.
    for(const it of items){ if(it.taken||it.type==="chest")continue; if(player.position.distanceTo(it.mesh.position)<1.35)collect(it); }
    // Enemy movement and gentle contact damage
    enemyHitCooldown-=dt;
    for(const e of enemies){ if(!e.userData.alive)continue; e.userData.phase+=dt*2; e.position.x=e.userData.baseX+Math.sin(e.userData.phase)*.75; e.position.y=Math.abs(Math.sin(e.userData.phase*1.3))*.12;
      const d=player.position.distanceTo(e.position);
      if(d<2.1 && enemyHitCooldown<=0){ health=Math.max(0,health-8); enemyHitCooldown=1.1; toast("Hati-hati, FAIA!"); vibrate(35); updateHud(); if(health<=0){ health=65; player.position.set(0,0,8); toast("FAIA beristirahat dan mencoba lagi!"); } }
    }
    // Gentle energy recovery
    energy=Math.min(100,energy+dt*1.2);
    // Chest interaction hint
    const chest=items.find(i=>i.type==="chest"&&!i.taken);
    if(chest && player.position.distanceTo(chest.mesh.position)<3.1){ $("mission-text").textContent="Tekan AMBIL untuk membuka peti harta karun!"; }
    updateHud();
  }
  function updateScene(dt){
    for(const it of items){ if(!it.taken){ it.mesh.rotation.y+=dt*1.1; if(it.type!=="chest")it.mesh.position.y=.85+Math.sin(performance.now()*.002+it.mesh.position.x)*.13; } }
    for(let i=particles.length-1;i>=0;i--){ const p=particles[i]; p.userData.life-=dt; p.position.addScaledVector(p.userData.vel,dt); p.userData.vel.y-=5*dt; p.scale.multiplyScalar(.97); if(p.userData.life<=0){scene.remove(p);p.geometry.dispose();particles.splice(i,1);} }
    // Smooth third-person follow camera
    const target=new THREE.Vector3(player.position.x,player.position.y+1.4,player.position.z);
    const desired=new THREE.Vector3(player.position.x,player.position.y+6.5,player.position.z+10.5);
    camera.position.lerp(desired,.09); camera.lookAt(target);
    if(lastToast>0){lastToast-=dt;if(lastToast<=0)$("toast").classList.remove("show");}
  }
  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.04);
    if(scene){ if(running&&!paused){updatePlayer(dt);updateScene(dt);} else if(player){updateScene(dt*.5);} renderer.render(scene,camera); }
  }
  // Virtual joystick supports touch and mouse.
  function setupJoystick(){
    const joy=$("joystick"),stick=$("stick");
    const move=(e)=>{const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=34,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max;}stick.style.transform=`translate(${dx}px,${dy}px)`;joystick.x=dx/max;joystick.y=dy/max;};
    const end=()=>{joystick.x=0;joystick.y=0;joystick.active=false;stick.style.transform="translate(0,0)";};
    joy.addEventListener("pointerdown",e=>{joy.setPointerCapture(e.pointerId);joystick.active=true;move(e);});
    joy.addEventListener("pointermove",e=>{if(joystick.active)move(e);});
    joy.addEventListener("pointerup",end);joy.addEventListener("pointercancel",end);
  }
  function bindButton(id,fn){$(id).addEventListener("pointerdown",e=>{e.preventDefault();ensureAudio();fn();});}
  function setupUI(){
    $("start-button").onclick=()=>{ensureAudio(); startLevel(1);};
    $("pause-button").onclick=pauseGame; $("resume-button").onclick=resumeGame;
    $("pause-levels").onclick=showLevels;
    $("pause-home").onclick=()=>{running=false;paused=false;document.body.classList.remove("playing");$("pause-screen").classList.add("hidden");$("hud").classList.add("hidden");$("title-screen").classList.remove("hidden");};
    $("level-back").onclick=()=>{$("level-screen").classList.add("hidden");if(running){resumeGame();}else $("title-screen").classList.remove("hidden");};
    $("inventory-back").onclick=()=>{$("inventory-screen").classList.add("hidden");$("title-screen").classList.remove("hidden");};
    $("settings-back").onclick=()=>{$("settings-screen").classList.add("hidden");$("title-screen").classList.remove("hidden");};
    $("result-map-button").onclick=()=>{$("result-screen").classList.add("hidden");showLevels();};
    $("next-level-button").onclick=()=>{$("result-screen").classList.add("hidden");startLevel(currentLevel===25?1:currentLevel+1);};
    $("upgrade-button").onclick=upgrade;
    bindButton("jump-button",()=>{if(!player.userData.jump){player.userData.jump=true;player.userData.jumpT=0;beep(420,.08);}});
    bindButton("attack-button",()=>attack(false)); bindButton("magic-button",()=>attack(true)); bindButton("interact-button",interact);
    setupJoystick();
    $("music-volume").value=save.settings.music; $("sfx-volume").value=save.settings.sfx; $("vibration-toggle").checked=save.settings.vibration; $("quality-select").value=save.settings.quality;
    $("music-volume").oninput=e=>{save.settings.music=+e.target.value;persist();};
    $("sfx-volume").oninput=e=>{save.settings.sfx=+e.target.value;persist();};
    $("vibration-toggle").onchange=e=>{save.settings.vibration=e.target.checked;persist();};
    $("quality-select").onchange=e=>{save.settings.quality=e.target.value;persist();resize();renderer.shadowMap.enabled=save.settings.quality!=="low";};
    $("start-button").addEventListener("contextmenu",e=>e.preventDefault());
    // Main menu secondary actions via keyboard shortcuts: I inventory, L levels, O settings.
    window.addEventListener("keydown",e=>{
      keys[e.code]=true;
      if(e.code==="Space"){e.preventDefault();if(player&&!player.userData.jump){player.userData.jump=true;player.userData.jumpT=0;}}
      if(e.code==="KeyJ")attack(false); if(e.code==="KeyK")attack(true); if(e.code==="KeyE")interact();
      if(e.code==="Escape"){if(!paused)pauseGame();else resumeGame();}
    });
    window.addEventListener("keyup",e=>keys[e.code]=false);
    // Add simple menu buttons in title card without extra project files.
    const card=document.querySelector(".title-card");
    const extras=document.createElement("div"); extras.className="menu-extras";
    extras.innerHTML='<button class="secondary-button" id="open-levels">PILIH LEVEL</button><button class="secondary-button" id="open-inventory">INVENTORY</button><button class="secondary-button" id="open-settings">PENGATURAN</button>';
    card.insertBefore(extras,card.querySelector(".tiny-note"));
    $("open-levels").onclick=()=>{renderLevelGrid();$("title-screen").classList.add("hidden");$("level-screen").classList.remove("hidden");};
    $("open-inventory").onclick=()=>{showInventory();};
    $("open-settings").onclick=()=>{$("title-screen").classList.add("hidden");$("settings-screen").classList.remove("hidden");};
  }
  init3D(); setupUI();
})();
