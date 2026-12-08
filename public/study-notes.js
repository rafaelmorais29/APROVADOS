export function createStudyNotes({storage,save,changed,delay=450}) {
  const key='aprovados-notas-pendentes';
  const drafts=new Map();
  const timers=new Map();
  const writes=new Map();
  const keyFor=(owner,id)=>JSON.stringify([owner,id]);
  try {
    for(const draft of JSON.parse(storage.getItem(key)??'[]')) {
      if(typeof draft.owner==='string'&&typeof draft.id==='string'&&typeof draft.note==='string') {
        drafts.set(keyFor(draft.owner,draft.id),draft);
      }
    }
  } catch {}
  function persist() {
    try {storage.setItem(key,JSON.stringify([...drafts.values()]));} catch {}
  }
  function flushOne(entryKey) {
    clearTimeout(timers.get(entryKey));
    timers.delete(entryKey);
    const draft=drafts.get(entryKey);
    if(!draft) return;
    const prior=writes.get(entryKey);
    if(prior?.draft===draft) return prior.done;
    const send=async()=>{
      if(drafts.get(entryKey)!==draft) return;
      try {
        await save(draft);
        if(drafts.get(entryKey)===draft) {
          drafts.delete(entryKey);
          persist();
          changed(draft,'Anotação salva.');
        }
      } catch {
        if(drafts.get(entryKey)===draft) changed(draft,'Anotação pendente. A sincronização será tentada novamente.');
      }
    };
    const active={draft,done:prior?prior.done.then(send):send()};
    writes.set(entryKey,active);
    active.done.finally(()=>{if(writes.get(entryKey)===active) writes.delete(entryKey);});
    return active.done;
  }
  return {
    stage(owner,id,note) {
      const entryKey=keyFor(owner,id);
      const draft={owner,id,note};
      drafts.set(entryKey,draft);
      persist();
      clearTimeout(timers.get(entryKey));
      timers.set(entryKey,setTimeout(()=>flushOne(entryKey),delay));
      changed(draft,'Salvando anotação…');
    },
    async flush(owner) {
      if(owner) await Promise.all([...drafts].filter(([,draft])=>draft.owner===owner).map(([entryKey])=>flushOne(entryKey)));
    },
    draft(owner,id) {return drafts.get(keyFor(owner,id))?.note;}
  };
}
