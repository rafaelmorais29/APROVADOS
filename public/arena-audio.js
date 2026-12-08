const key='aprovados-arena-settings';
const defaults={effects:false,music:false,volume:45,mascot:true,motion:true};
export function getArenaSettings() {
  try { return {...defaults,...JSON.parse(localStorage.getItem(key))}; }
  catch { return {...defaults}; }
}
export function arenaAudio() {
  let settings=getArenaSettings();
  let context;
  let bus;
  let effectsTrack;
  let musicTrack;
  let musicTimer;
  let noteIndex=0;
  function note(hz,delay,length,volume,type='sine',track=effectsTrack) {
    if (context?.state!=='running') return;
    const start=context.currentTime+delay;
    const oscillator=context.createOscillator();
    const envelope=context.createGain();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(hz,start);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+.018);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
    oscillator.connect(envelope).connect(track);
    oscillator.start(start);
    oscillator.stop(start+length+.015);
  }
  function stopMusic() {
    clearInterval(musicTimer);
    musicTimer=undefined;
  }
  function startMusic() {
    if (!settings.music || context?.state!=='running' || musicTimer) return;
    const melody=[146.83,220,293.66,349.23,174.61,261.63,329.63,392,130.81,196,261.63,329.63,164.81,246.94,293.66,392];
    musicTimer=setInterval(()=>{
      const count=noteIndex++%melody.length;
      note(melody[count],0,.48,.075,'sine',musicTrack);
      if (count%4===0) note(melody[count]/2,0,.62,.058,'sine',musicTrack);
    },460);
  }
  function unlock() {
    if (!settings.effects && !settings.music) return;
    try {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context=new Audio();
        bus=context.createGain();
        effectsTrack=context.createGain();
        musicTrack=context.createGain();
        effectsTrack.connect(bus);
        musicTrack.connect(bus);
        bus.connect(context.destination);
      }
      effectsTrack.gain.setTargetAtTime(Number(settings.effects),context.currentTime,.02);
      musicTrack.gain.setTargetAtTime(Number(settings.music),context.currentTime,.02);
      bus.gain.setTargetAtTime(settings.volume/100,context.currentTime,.025);
      void context.resume().then(startMusic).catch(()=>{});
    } catch {}
  }
  function pause() {
    stopMusic();
    if (context?.state==='running') void context.suspend().catch(()=>{});
  }
  function save(form) {
    settings={effects:form.effects==='on',music:form.music==='on',mascot:form.mascot==='on',motion:form.motion==='on',
      volume:Math.min(100,Math.max(0,Number(form.volume)||0))};
    try { localStorage.setItem(key,JSON.stringify(settings)); } catch {}
    if (!settings.music) stopMusic();
    if (!settings.effects && !settings.music) pause();
    else unlock();
  }
  function cue(event) {
    if (!settings.effects || context?.state!=='running') return;
    if (event==='spin') {
      note(225,0,.19,.13,'triangle');
      [.1,.2,.29,.38,.48,.6,.74,.9,1.09,1.32,1.58,1.88,2.22,2.49].forEach((delay,index)=>
        note(410+index*11,delay,.055,.075,'triangle'));
      return;
    }
    const notes={
      click:[520],category:[350,523,698],right:[523,660,784],wrong:[315,225],timeout:[445,334,223],
      score:[880,1046],win:[392,523,659,784,1046],lose:[440,392,294],tie:[392,493,392],unlock:[660,784,988]
    }[event] ?? [];
    notes.forEach((hz,index)=>note(hz,index*.105,event==='click'?.07:.2,.13,event==='wrong'?'triangle':'sine'));
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  return {get settings(){return settings;},unlock,pause,save,cue};
}
