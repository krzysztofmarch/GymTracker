window.openExercisePicker = function(opts){
  const isEn = document.documentElement.lang === 'en';
  const dbList = isEn ? (window.EXERCISE_DB_EN || []) : (window.EXERCISE_DB_PL || []);
  let activeCat = 'ALL';
  let query = '';

  const oldModal = document.getElementById('exPickerModal');
  if(oldModal) oldModal.remove();

  const overlay = document.createElement('div');
  overlay.id = 'exPickerModal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(8,10,14,.86);z-index:9999;display:flex;align-items:flex-end;justify-content:center;padding:12px;backdrop-filter:blur(4px)';

  const box = document.createElement('div');
  box.style.cssText = 'width:100%;max-width:640px;max-height:86vh;background:#171c24;border:1px solid #2b3441;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px rgba(0,0,0,.6)';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px';
  const titleEl = document.createElement('strong');
  titleEl.style.fontSize = '18px';
  titleEl.textContent = isEn ? 'Choose Exercise' : 'Wybierz ćwiczenie';
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'background:#202733;border:1px solid #2b3441;border-radius:10px;padding:6px 11px;font-weight:800;color:#9ba7b5';
  closeBtn.onclick = function(){ overlay.remove(); };
  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  const searchIn = document.createElement('input');
  searchIn.type = 'text';
  searchIn.placeholder = isEn ? 'Search exercise (e.g. bench, squat, curl)...' : 'Szukaj ćwiczenia (np. ławka, przysiad, hantl)...';
  searchIn.style.cssText = 'width:100%;background:#0e131a;border:1px solid #2b3441;border-radius:12px;padding:12px;color:#f3f5f7;outline:none';

  const catsWrap = document.createElement('div');
  catsWrap.style.cssText = 'display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;flex-shrink:0';

  const listWrap = document.createElement('div');
  listWrap.style.cssText = 'overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:6px;padding-right:2px;min-height:180px';

  const customBtn = document.createElement('button');
  customBtn.textContent = isEn ? '+ Type custom exercise name...' : '+ Wpisz własną nazwę ręcznie...';
  customBtn.style.cssText = 'width:100%;background:#202733;border:1px dashed #a3e635;border-radius:12px;padding:12px;color:#a3e635;font-weight:800;font-size:13px;flex-shrink:0';
  customBtn.onclick = function(){
    const next = prompt(isEn ? 'Enter custom exercise name:' : 'Wpisz własną nazwę ćwiczenia:', opts.currentName || '');
    if(next && next.trim()){
      overlay.remove();
      opts.onSelect(next.trim());
    }
  };

  function renderCats(){
    catsWrap.innerHTML = '';
    const allCats = [{cat: 'ALL', label: isEn ? 'All' : 'Wszystkie'}].concat(dbList.map(function(c){ return {cat: c.cat, label: c.cat}; }));
    allCats.forEach(function(c){
      const b = document.createElement('button');
      const active = activeCat === c.cat;
      b.textContent = c.label;
      b.style.cssText = 'padding:7px 11px;border-radius:10px;font-size:12px;font-weight:800;white-space:nowrap;border:1px solid ' + (active ? '#a3e635' : '#2b3441') + ';background:' + (active ? '#253619' : '#0e131a') + ';color:' + (active ? '#a3e635' : '#9ba7b5');
      b.onclick = function(){ activeCat = c.cat; renderCats(); renderItems(); };
      catsWrap.appendChild(b);
    });
  }

  function renderItems(){
    listWrap.innerHTML = '';
    const q = query.trim().toLowerCase();
    let results = [];
    dbList.forEach(function(group){
      if(activeCat !== 'ALL' && group.cat !== activeCat) return;
      group.items.forEach(function(item){
        if(!q || item.toLowerCase().indexOf(q) !== -1){
          results.push(item);
        }
      });
    });

    if(!results.length){
      const empty = document.createElement('div');
      empty.style.cssText = 'text-align:center;color:#9ba7b5;padding:24px 10px;font-size:14px';
      empty.textContent = isEn ? 'No matching exercises found. Use the button below to add your own.' : 'Brak pasujących ćwiczeń. Użyj przycisku poniżej, aby wpisać własną nazwę.';
      listWrap.appendChild(empty);
      return;
    }

    results.forEach(function(name){
      const row = document.createElement('button');
      row.textContent = name;
      row.style.cssText = 'text-align:left;background:#0e131a;border:1px solid #2b3441;border-radius:11px;padding:11px 12px;color:#f3f5f7;font-size:14px;line-height:1.35';
      row.onclick = function(){
        overlay.remove();
        opts.onSelect(name);
      };
      listWrap.appendChild(row);
    });
  }

  searchIn.oninput = function(){
    query = searchIn.value;
    renderItems();
  };

  overlay.onclick = function(e){ if(e.target === overlay) overlay.remove(); };

  box.appendChild(header);
  box.appendChild(searchIn);
  box.appendChild(catsWrap);
  box.appendChild(listWrap);
  box.appendChild(customBtn);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  renderCats();
  renderItems();
  setTimeout(function(){ searchIn.focus(); }, 60);
};
