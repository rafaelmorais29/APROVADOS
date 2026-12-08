(() => {
  let preference;
  try { preference=localStorage.getItem('aprovados-theme'); } catch {}
  const system=matchMedia('(prefers-color-scheme: dark)');
  function apply() {
    document.documentElement.dataset.theme=preference==='dark' || (preference!=='light' && system.matches)?'dark':'light';
  }
  window.addEventListener('aprovados:theme',event=>{
    preference=event.detail;
    try { localStorage.setItem('aprovados-theme',preference); } catch {}
    apply();
  });
  system.addEventListener('change',apply);
  apply();
})();
