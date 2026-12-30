window.GymCoach = (function(){
  function estimate1RM(w, r){
    w = Number(w) || 0; r = Number(r) || 0;
    if(w <= 0 || r <= 0) return 0;
    if(r === 1) return Math.round(w);
    return Math.round(w * (1 + r / 30));
  }

  function calcMacros(kcal, weight, phase){
    const w = Number(weight) || 75;
    const proteinG = Math.round(w * (phase === 'cut' ? 2.1 : 1.9));
    const fatG = Math.round((kcal * (phase === 'cut' ? 0.25 : 0.27)) / 9);
    const remKcal = Math.max(0, kcal - (proteinG * 4) - (fatG * 9));
    const carbsG = Math.round(remKcal / 4);
    return { kcal: Math.round(kcal), p: proteinG, f: fatG, c: carbsG };
  }

  function computeBaseTargets(profile, currentWeight, phase){
    const sex = profile.sex || 'male';
    const age = Number(profile.age) || 30;
    const height = Number(profile.height) || 178;
    const w = Number(currentWeight) || Number(profile.startWeight) || 80;
    const act = Number(profile.activity) || 1.55;

    const bmr = sex === 'female'
      ? (10 * w) + (6.25 * height) - (5 * age) - 161
      : (10 * w) + (6.25 * height) - (5 * age) + 5;
    const tdee = Math.round(bmr * act);
    const targetKcal = phase === 'cut' ? Math.max(1300, tdee - 450) : (tdee + 280);
    return { bmr: Math.round(bmr), tdee: tdee, targetKcal: targetKcal };
  }

  function evaluateWeeklyAdjustment(db, isEn){
    const prof = db.nutrition;
    if(!prof || !prof.targetKcal) return null;
    const bwList = (db.bodyweight || []).slice().sort(function(a, b){ return new Date(b.date) - new Date(a.date); });
    if(bwList.length < 2) return null;

    const latest = bwList[0];
    const latestDate = new Date(latest.date);
    const weekAgo = bwList.find(function(x){
      const diffDays = (latestDate - new Date(x.date)) / (1000 * 60 * 60 * 24);
      return diffDays >= 6 && diffDays <= 21;
    }) || bwList[bwList.length - 1];

    const daysDiff = Math.max(1, Math.round((latestDate - new Date(weekAgo.date)) / (1000 * 60 * 60 * 24)));
    if(daysDiff < 5) return null;

    const diffKg = Number((latest.weight - weekAgo.weight).toFixed(2));
    const weeklyRate = Number(((diffKg / daysDiff) * 7).toFixed(2));
    const phase = db.phase || 'bulk';

    if(phase === 'cut'){
      if(weeklyRate > -0.15){
        return {
          delta: -150,
          newKcal: Math.max(1300, prof.targetKcal - 150),
          reason: isEn
            ? 'Weight changed by ' + (diffKg >= 0 ? '+' : '') + diffKg + ' kg over ' + daysDiff + ' days (stalled). Reducing by 150 kcal to restart fat loss.'
            : 'Waga zmieniła się o ' + (diffKg >= 0 ? '+' : '') + diffKg + ' kg w ' + daysDiff + ' dni (zastój). Sugerowana redukcja o −150 kcal, aby ruszyć spalanie.'
        };
      }
      if(weeklyRate < -(latest.weight * 0.011)){
        return {
          delta: 150,
          newKcal: prof.targetKcal + 150,
          reason: isEn
            ? 'Weight dropping too fast (' + weeklyRate + ' kg/week). Adding +150 kcal to protect muscle mass.'
            : 'Waga spada zbyt szybko (' + weeklyRate + ' kg/tydz.). Sugerowane dodanie +150 kcal dla ochrony mięśni.'
        };
      }
      return {
        delta: 0,
        newKcal: prof.targetKcal,
        reason: isEn
          ? 'Optimal cutting pace (' + weeklyRate + ' kg/week). Keep your current calorie target!'
          : 'Idealne tempo redukcji (' + weeklyRate + ' kg/tydz.). Utrzymaj obecne kalorie!'
      };
    } else {
      if(weeklyRate < 0.1){
        return {
          delta: 200,
          newKcal: prof.targetKcal + 200,
          reason: isEn
            ? 'Weight gained only ' + (diffKg >= 0 ? '+' : '') + diffKg + ' kg over ' + daysDiff + ' days. Adding +200 kcal to drive muscle growth.'
            : 'Waga wzrosła tylko o ' + (diffKg >= 0 ? '+' : '') + diffKg + ' kg w ' + daysDiff + ' dni. Sugerowane podbicie o +200 kcal na dalszy wzrost.'
        };
      }
      if(weeklyRate > 0.65){
        return {
          delta: -150,
          newKcal: prof.targetKcal - 150,
          reason: isEn
            ? 'Weight rising fast (+' + weeklyRate + ' kg/week). Trimming 150 kcal to minimize excess fat gain.'
            : 'Waga rośnie zbyt szybko (+' + weeklyRate + ' kg/tydz.). Sugerowane ucięcie −150 kcal, aby ograniczyć zalewanie.'
        };
      }
      return {
        delta: 0,
        newKcal: prof.targetKcal,
        reason: isEn
          ? 'Solid lean bulking pace (+' + weeklyRate + ' kg/week). Keep your current surplus!'
          : 'Optymalne tempo budowania masy (+' + weeklyRate + ' kg/tydz.). Utrzymaj obecną nadwyżkę!'
      };
    }
  }
  function analyzeSessionAdvanced(sessionObj, allLogs, db, isEn){
    const phase = sessionObj.phase || db.phase || 'bulk';
    const isCut = phase === 'cut';
    const samePlanLogs = (allLogs || []).filter(function(l){
      return l.id !== sessionObj.id && (l.planId === sessionObj.planId || l.planName === sessionObj.planName);
    }).sort(function(a, b){ return new Date(b.date) - new Date(a.date); });

    const prevSession = samePlanLogs[0] || null;
    const prev2Session = samePlanLogs[1] || null;

    function vol(s){
      let t = 0;
      (s.items || []).forEach(function(it){
        if((it.mode || 'weight') !== 'weight') return;
        (it.sets || []).forEach(function(st){ t += (Number(st.weight) || 0) * (Number(st.reps) || 0); });
      });
      return Math.round(t);
    }

    const curVol = vol(sessionObj);
    const curCardio = Number(sessionObj.cardio) || 0;
    const pName = sessionObj.planName || (isEn ? 'Workout' : 'Trening');

    if(!prevSession){
      return {
        phase: phase,
        headline: isEn
          ? 'First logged session: ' + pName + ' (' + (isCut ? 'CUTTING' : 'BULKING') + '). Baseline 1RM & volume set!'
          : 'Pierwszy zapis: ' + pName + ' (' + (isCut ? 'REDUKCJA' : 'OKRES MASOWY') + '). Wyznaczono bazę siły i 1RM!',
        summary: isCut
          ? (isEn ? 'AI Coach: Focus on keeping top weights steady during your caloric deficit.' : 'Trener AI: Priorytetem na redukcji jest obrona obecnych ciężarów mimo ujemnego bilansu.')
          : (isEn ? 'AI Coach: Use these 1RM estimates as your baseline — aim for +1 rep or +1.25/2.5 kg next time.' : 'Trener AI: Traktuj te szacowane maksy (1RM) jako punkt wyjścia — celuj w +1 powt. lub mikro-skok ciężaru.'),
        exNotes: (sessionObj.items || []).map(function(it){
          const mode = it.mode || 'weight';
          const sets = it.sets || [];
          if(mode === 'time'){
            const m = Math.max.apply(null, [0].concat(sets.map(function(s){ return Number(s.weight) || 0; })));
            return {name: it.name, status: 'eq', text: m ? (isEn ? 'Baseline time: ' + m + ' sec.' : 'Bazowy czas: ' + m + ' sek.') : (isEn ? 'Skipped.' : 'Pominięto.')};
          }
          if(mode === 'reps'){
            const r = sets.reduce(function(a, s){ return a + (Number(s.reps) || 0); }, 0);
            return {name: it.name, status: 'eq', text: r ? (isEn ? 'Baseline reps: ' + r + ' total.' : 'Baza powtórzeń: ' + r + ' łącznie.') : (isEn ? 'Skipped.' : 'Pominięto.')};
          }
          let best1RM = 0, maxW = 0;
          sets.forEach(function(s){
            const w = Number(s.weight) || 0, r = Number(s.reps) || 0;
            if(w > maxW) maxW = w;
            const rm = estimate1RM(w, r);
            if(rm > best1RM) best1RM = rm;
          });
          return {
            name: it.name,
            status: 'eq',
            text: maxW ? (isEn ? 'Max: ' + maxW + ' kg • Est. 1RM: ~' + best1RM + ' kg.' : 'Maks: ' + maxW + ' kg • Szacowane 1RM: ~' + best1RM + ' kg.') : (isEn ? 'Skipped.' : 'Pominięto.')
          };
        }),
        coachTip: isEn
          ? 'Open the Calorie Calculator in Tools to set your adaptive daily kcal & macros.'
          : 'Ustaw swoje zapotrzebowanie w nowym narzędziu „Kalkulator kcal”, aby AI łączyło postępy siłowe z dietą.'
      };
    }

    const prevVol = vol(prevSession);
    const volDiff = curVol - prevVol;
    const volPct = prevVol > 0 ? Math.round((volDiff / prevVol) * 100) : 0;

    let up = 0, dn = 0, plateauCount = 0;
    const exNotes = [];

    (sessionObj.items || []).forEach(function(curIt, idx){
      const prevIt = (prevSession.items || []).find(function(p){ return p.name.trim().toLowerCase() === curIt.name.trim().toLowerCase(); }) || (prevSession.items || [])[idx];
      if(!prevIt) return;
      const mode = curIt.mode || 'weight';

      if(mode === 'time'){
        const c = (curIt.sets || []).reduce(function(a, s){ return a + (Number(s.weight) || 0); }, 0);
        const p = (prevIt.sets || []).reduce(function(a, s){ return a + (Number(s.weight) || 0); }, 0);
        if(!c && !p) return;
        if(c > p){ up++; exNotes.push({name: curIt.name, status: 'up', text: '+' + (c - p) + 's (' + c + 's vs ' + p + 's).'}); }
        else if(c === p){ exNotes.push({name: curIt.name, status: 'eq', text: (isEn ? 'Maintained: ' : 'Utrzymano: ') + c + 's.'}); }
        else { dn++; exNotes.push({name: curIt.name, status: 'dn', text: (c - p) + 's (' + c + 's vs ' + p + 's).'}); }
        return;
      }

      const curSets = curIt.sets || [];
      const prevSets = prevIt.sets || [];
      const curReps = curSets.reduce(function(a, s){ return a + (Number(s.reps) || 0); }, 0);
      const prevReps = prevSets.reduce(function(a, s){ return a + (Number(s.reps) || 0); }, 0);

      if(mode === 'reps'){
        if(!curReps && !prevReps) return;
        if(curReps > prevReps){ up++; exNotes.push({name: curIt.name, status: 'up', text: '+' + (curReps - prevReps) + (isEn ? ' reps (' : ' powt. (') + curReps + ' vs ' + prevReps + ').'}); }
        else if(curReps === prevReps){ exNotes.push({name: curIt.name, status: 'eq', text: (isEn ? 'Matched: ' : 'Powtórzono: ') + curReps + (isEn ? ' reps.' : ' powt.')}); }
        else { dn++; exNotes.push({name: curIt.name, status: 'dn', text: (curReps - prevReps) + (isEn ? ' reps (' : ' powt. (') + curReps + ' vs ' + prevReps + ').'}); }
        return;
      }

      let cur1RM = 0, curMaxW = 0, curTopReps = 0;
      curSets.forEach(function(s){
        const w = Number(s.weight) || 0, r = Number(s.reps) || 0;
        if(w > curMaxW){ curMaxW = w; curTopReps = r; }
        const rm = estimate1RM(w, r);
        if(rm > cur1RM) cur1RM = rm;
      });
      let prev1RM = 0, prevMaxW = 0;
      prevSets.forEach(function(s){
        const w = Number(s.weight) || 0, r = Number(s.reps) || 0;
        if(w > prevMaxW) prevMaxW = w;
        const rm = estimate1RM(w, r);
        if(rm > prev1RM) prev1RM = rm;
      });

      if(!curMaxW && !prevMaxW) return;

      let prev2MaxW = 0;
      if(prev2Session){
        const p2It = (prev2Session.items || []).find(function(p){ return p.name.trim().toLowerCase() === curIt.name.trim().toLowerCase(); });
        if(p2It) (p2It.sets || []).forEach(function(s){ if((Number(s.weight) || 0) > prev2MaxW) prev2MaxW = Number(s.weight) || 0; });
      }
      const isStalled = prev2MaxW > 0 && curMaxW === prevMaxW && prevMaxW === prev2MaxW && curReps <= prevReps;
      if(isStalled) plateauCount++;

      const readyToBump = curTopReps >= 12 && curMaxW > 0;
      const rmTag = ' [1RM: ~' + cur1RM + ' kg]';

      if(curMaxW > prevMaxW || cur1RM > prev1RM){
        up++;
        exNotes.push({
          name: curIt.name,
          status: 'up',
          text: (isEn
            ? 'Strength up! ' + curMaxW + ' kg (' + curReps + ' reps vs ' + prevReps + ')' + rmTag + (readyToBump ? ' → Ready for +2.5 kg!' : '')
            : 'Progres siły! ' + curMaxW + ' kg (' + curReps + ' powt. vs ' + prevReps + ')' + rmTag + (readyToBump ? ' → Gotowość na +2.5 kg!' : ''))
        });
      } else if(curMaxW === prevMaxW && curReps === prevReps){
        exNotes.push({
          name: curIt.name,
          status: 'eq',
          text: (isEn
            ? 'Matched (' + curMaxW + ' kg, ' + curReps + ' reps)' + rmTag + (isStalled ? ' • 3rd session plateau: try +1.25 kg micro-load or change rep range.' : (readyToBump ? ' → Ready for +2.5 kg!' : ''))
            : 'Powtórzono (' + curMaxW + ' kg, ' + curReps + ' powt.)' + rmTag + (isStalled ? ' • Zastój od 3 sesji: spróbuj mikro-obciążenia +1.25 kg lub zmiany zakresu powtórzeń.' : (readyToBump ? ' → Gotowość na +2.5 kg!' : '')))
        });
      } else {
        dn++;
        exNotes.push({
          name: curIt.name,
          status: 'dn',
          text: (isEn
            ? 'Dip (' + curMaxW + ' kg vs ' + prevMaxW + ' kg, ' + curReps + ' vs ' + prevReps + ' reps)' + rmTag
            : 'Spadek (' + curMaxW + ' kg vs ' + prevMaxW + ' kg, ' + curReps + ' vs ' + prevReps + ' powt.)' + rmTag)
        });
      }
    });

    const headline = volDiff > 0
      ? (isEn ? 'Volume +' + volDiff + ' kg (+' + volPct + '%) • Strength up in ' + up + ' exercises!' : 'Tonaż +' + volDiff + ' kg (+' + volPct + '%) • Progres w ' + up + ' ćw.!')
      : (volDiff === 0
        ? (isEn ? 'Exact same volume (' + curVol + ' kg) as last session.' : 'Identyczny tonaż (' + curVol + ' kg) jak ostatnio.')
        : (isEn ? 'Volume ' + volDiff + ' kg (' + volPct + '%) • ' + up + ' up / ' + dn + ' down' : 'Tonaż ' + volDiff + ' kg (' + volPct + '%) • ' + up + ' progres / ' + dn + ' spadek'));

    let summary = '';
    if(dn >= 3 && !isCut){
      summary = isEn
        ? 'AI Fatigue Alert: Dips across ' + dn + ' lifts suggest accumulated CNS fatigue. Consider a deload week (-15% weight) or an extra rest day.'
        : 'Alert zmęczenia AI: Spadek w ' + dn + ' ćwiczeniach sugeruje kumulację zmęczenia. Rozważ tydzień lżejszy (deload -15% ciężaru) lub dodatkowy dzień wolny.';
    } else if(plateauCount >= 2){
      summary = isEn
        ? 'AI Plateau Detector: ' + plateauCount + ' exercises have stalled for 3 sessions. Break the plateau by switching rep ranges (e.g., 6-8 instead of 10-12).'
        : 'Detektor zastoju AI: W ' + plateauCount + ' ćwiczeniach wynik stoi od 3 sesji. Przełam stagnację zmieniając zakres powtórzeń (np. 6–8 zamiast 10–12).';
    } else if(isCut){
      summary = isEn
        ? 'CUTTING AI: ' + up + ' lifts progressed, ' + dn + ' dipped. Retaining top weights in a deficit confirms your calories and protein are on point.'
        : 'AI REDUKCJA: Progres w ' + up + ' ćw., spadek w ' + dn + ' ćw. Utrzymanie ciężarów roboczych w deficycie potwierdza dobrze dobraną kaloryczność.';
    } else {
      summary = isEn
        ? 'BULKING AI: ' + up + ' lifts progressed, ' + dn + ' dipped. Solid progressive overload — keep pushing top sets.'
        : 'AI OKRES MASOWY: Progres w ' + up + ' ćw., spadek w ' + dn + ' ćw. Bardzo dobry bodziec — kontynuuj progresję w głównych seriach.';
    }

    const adj = evaluateWeeklyAdjustment(db, isEn);
    let coachTip = adj
      ? adj.reason
      : (isCut
        ? (isEn ? 'Cardio: ' + curCardio + ' min. Log bodyweight weekly in Calorie Calculator for automatic kcal adjustments.' : 'Cardio: ' + curCardio + ' min. Wpisuj wagę co tydzień w Kalkulatorze kcal, aby AI automatycznie korygowało kalorie.')
        : (isEn ? 'Log your bodyweight weekly in Calorie Calculator to make sure your surplus drives steady lean gains.' : 'Wpisuj wagę co tydzień w Kalkulatorze kcal, aby upewnić się, że nadwyżka buduje czystą masę.'));

    return { phase: phase, headline: headline, summary: summary, exNotes: exNotes, coachTip: coachTip };
  }

  function renderCalorieTool(ctx){
    const db = ctx.db, isEn = ctx.isEn, tag = ctx.tag, voidTag = ctx.voidTag, persist = ctx.persist, home = ctx.home;
    const bwList = (db.bodyweight || []).slice().sort(function(a, b){ return new Date(b.date) - new Date(a.date); });
    const latestBw = bwList.length ? bwList[0].weight : '';
    const prof = db.nutrition || { sex: 'male', age: 30, height: 178, startWeight: latestBw || 80, activity: 1.55, targetKcal: 0 };
    const curW = latestBw || prof.startWeight || 80;
    const phase = db.phase || 'bulk';

    function saveProfileAndCalc(){
      const sex = document.getElementById('ncSex').value;
      const age = Number(document.getElementById('ncAge').value) || 30;
      const height = Number(document.getElementById('ncHeight').value) || 178;
      const weight = Number(document.getElementById('ncWeight').value) || curW;
      const activity = Number(document.getElementById('ncAct').value) || 1.55;
      const base = computeBaseTargets({ sex: sex, age: age, height: height, startWeight: weight, activity: activity }, weight, db.phase || 'bulk');
      db.nutrition = { sex: sex, age: age, height: height, startWeight: weight, activity: activity, bmr: base.bmr, tdee: base.tdee, targetKcal: base.targetKcal, updatedAt: new Date().toISOString() };
      if(!bwList.length || Number(bwList[0].weight) !== weight){
        db.bodyweight.unshift({ date: new Date().toISOString(), weight: weight });
      }
      persist();
      renderCalorieTool(ctx);
    }

    function applyWeeklyAdjustment(newKcal){
      if(!db.nutrition) return;
      db.nutrition.targetKcal = newKcal;
      db.nutrition.updatedAt = new Date().toISOString();
      persist();
      renderCalorieTool(ctx);
    }

    window._ncSave = saveProfileAndCalc;
    window._ncApplyAdj = applyWeeklyAdjustment;

    const adj = evaluateWeeklyAdjustment(db, isEn);
    const macros = prof.targetKcal ? calcMacros(prof.targetKcal, curW, phase) : null;

    const adjCard = (adj && prof.targetKcal) ? tag('div', 'class="card ai-box ' + (phase === 'cut' ? 'cut' : '') + '"',
      tag('div', 'class="eyebrow"', isEn ? 'WEEKLY AI WEIGHT CHECK' : 'COTYGODNIOWA ANALIZA WAGI AI') +
      tag('p', 'style="margin:0 0 10px;font-size:14px;line-height:1.45"', adj.reason) +
      (adj.delta !== 0
        ? tag('button', 'class="primary" onclick="window._ncApplyAdj(' + adj.newKcal + ')"', (isEn ? 'APPLY NEW TARGET: ' : 'ZASTOSUJ NOWY CEL: ') + adj.newKcal + ' kcal (' + (adj.delta > 0 ? '+' : '') + adj.delta + ' kcal)')
        : tag('span', 'class="tag"', isEn ? 'NO CHANGE NEEDED' : 'KALORIE OPTYMALNE'))
    ) : '';

    const resultCard = macros ? tag('div', 'class="card"',
      tag('div', 'class="row"',
        tag('div', 'class="eyebrow" style="margin:0"', isEn ? 'DAILY TARGET (' + (phase === 'cut' ? 'CUTTING' : 'BULKING') + ')' : 'DZIENNY CEL (' + (phase === 'cut' ? 'REDUKCJA' : 'MASA') + ')') +
        tag('span', 'class="tag ' + (phase === 'cut' ? 'blue' : '') + '"', 'TDEE: ' + (prof.tdee || '-') + ' kcal')
      ) +
      tag('div', 'style="font-size:34px;font-weight:900;color:var(--green);margin:10px 0 4px"', macros.kcal + ' kcal') +
      tag('p', 'class="muted" style="margin:0 0 12px;font-size:13px"', (isEn ? 'Based on weight: ' : 'Wyliczono dla wagi: ') + curW + ' kg • BMR: ' + (prof.bmr || '-') + ' kcal') +
      tag('div', 'class="stats-grid"',
        tag('div', 'class="stat-box"', tag('b', '', macros.p + ' g') + tag('span', '', isEn ? 'Protein' : 'Białko')) +
        tag('div', 'class="stat-box"', tag('b', '', macros.c + ' g') + tag('span', '', isEn ? 'Carbs' : 'Węglowodany')) +
        tag('div', 'class="stat-box"', tag('b', '', macros.f + ' g') + tag('span', '', isEn ? 'Fats' : 'Tłuszcze'))
      )
    ) : '';

    const sexSel = '<select id="ncSex" style="width:100%;background:#0e131a;border:1px solid #2b3441;border-radius:12px;padding:13px;color:#f3f5f7">' +
      '<option value="male"' + (prof.sex === 'male' ? ' selected' : '') + '>' + (isEn ? 'Male' : 'Mężczyzna') + '</option>' +
      '<option value="female"' + (prof.sex === 'female' ? ' selected' : '') + '>' + (isEn ? 'Female' : 'Kobieta') + '</option></select>';

    const acts = [
      { v: 1.2, l: isEn ? 'Sedentary (desk job, no workouts)' : 'Siedzący (brak dodatkowej aktywności)' },
      { v: 1.375, l: isEn ? 'Light (1-2 workouts / week)' : 'Lekka aktywność (1–2 treningi / tydz.)' },
      { v: 1.55, l: isEn ? 'Moderate (3-4 workouts / week)' : 'Umiarkowana (3–4 treningi / tydz.)' },
      { v: 1.725, l: isEn ? 'Active (5-6 workouts / week)' : 'Wysoka (5–6 treningów / tydz.)' },
      { v: 1.9, l: isEn ? 'Very active (physical job + training)' : 'Bardzo wysoka (praca fizyczna + treningi)' }
    ];
    const actSel = '<select id="ncAct" style="width:100%;background:#0e131a;border:1px solid #2b3441;border-radius:12px;padding:13px;color:#f3f5f7">' +
      acts.map(function(a){ return '<option value="' + a.v + '"' + (Number(prof.activity) === a.v ? ' selected' : '') + '>' + a.l + '</option>'; }).join('') + '</select>';

    document.getElementById('view').innerHTML =
      tag('button', 'class="secondary back" onclick="home()"', isEn ? '← Back' : '← Wróć') +
      tag('div', 'class="eyebrow"', isEn ? 'ADAPTIVE NUTRITION AI' : 'ADAPTACYJNY KALKULATOR AI') +
      tag('h1', '', isEn ? 'Calorie & Macro Calculator' : 'Kalkulator kalorii i makro') +
      tag('p', 'class="muted"', isEn ? 'Calculates targets for your active phase and adjusts weekly based on your logged bodyweight.' : 'Wylicza kalorie pod wybrany etap (masa/redukcja) i koryguje je co tydzień na podstawie wpisów wagi.') +
      resultCard + adjCard +
      tag('div', 'class="card"',
        tag('div', 'class="eyebrow"', isEn ? 'YOUR BODY DATA' : 'TWOJE DANE') +
        tag('div', 'class="field"', tag('label', '', isEn ? 'Sex' : 'Płeć') + sexSel) +
        tag('div', 'class="field"', tag('label', '', isEn ? 'Age (years)' : 'Wiek (lata)') + voidTag('input', 'id="ncAge" type="number" value="' + prof.age + '"')) +
        tag('div', 'class="field"', tag('label', '', isEn ? 'Height (cm)' : 'Wzrost (cm)') + voidTag('input', 'id="ncHeight" type="number" value="' + prof.height + '"')) +
        tag('div', 'class="field"', tag('label', '', isEn ? 'Current weight (kg)' : 'Aktualna waga (kg)') + voidTag('input', 'id="ncWeight" type="number" step="0.1" value="' + curW + '"')) +
        tag('div', 'class="field"', tag('label', '', isEn ? 'Activity level' : 'Poziom aktywności') + actSel) +
        tag('button', 'class="primary" onclick="window._ncSave()"', isEn ? 'CALCULATE & SAVE TARGET' : 'OBLICZ I ZAPISZ CEL KALORYCZNY')
      );
  }
  function calcSessionExp(session){
    const phase = session.phase || 'bulk';
    const isCut = phase === 'cut';
    let tonnage = 0;
    let totalReps = 0;
    let timeSec = 0;

    (session.items || []).forEach(function(it){
      const mode = it.mode || 'weight';
      (it.sets || []).forEach(function(s){
        const w = Number(s.weight) || 0;
        const r = Number(s.reps) || 0;
        if(mode === 'weight'){
          tonnage += w * r;
          totalReps += r;
        } else if(mode === 'reps'){
          totalReps += r;
        } else if(mode === 'time'){
          timeSec += w;
        }
      });
    });

    const cardioMin = Number(session.cardio) || 0;
    const baseBonus = 100;
    let ptsTonnage = 0, ptsReps = 0, ptsCardio = 0;

    if(isCut){
      ptsTonnage = Math.round(tonnage / 30);
      ptsReps = Math.round(totalReps * 5 + (timeSec / 5));
      ptsCardio = Math.round(cardioMin * 22);
    } else {
      ptsTonnage = Math.round(tonnage / 15);
      ptsReps = Math.round(totalReps * 2 + (timeSec / 8));
      ptsCardio = Math.round(cardioMin * 8);
    }

    const total = baseBonus + ptsTonnage + ptsReps + ptsCardio;
    return {
      total: total,
      base: baseBonus,
      tonnage: ptsTonnage,
      reps: ptsReps,
      cardio: ptsCardio,
      phase: phase
    };
  }

  function getLevelState(logs){
    let totalExp = 0;
    const breakdown = (logs || []).map(function(s){
      const xp = calcSessionExp(s);
      totalExp += xp.total;
      return { session: s, xp: xp };
    });

    let level = 1;
    let expIntoLevel = totalExp;
    let reqForNext = 1000;

    while(expIntoLevel >= reqForNext){
      expIntoLevel -= reqForNext;
      level++;
      reqForNext = 1000 + (level - 1) * 350;
    }

    const pct = Math.min(100, Math.round((expIntoLevel / reqForNext) * 100));
    return {
      level: level,
      totalExp: totalExp,
      expIntoLevel: expIntoLevel,
      reqForNext: reqForNext,
      pct: pct,
      breakdown: breakdown
    };
  }

  function getRankTitle(lvl, isEn){
    if(lvl >= 25) return isEn ? 'Iron Legend' : 'Legenda Żelaza';
    if(lvl >= 18) return isEn ? 'Apex Titan' : 'Tytan Siłowni';
    if(lvl >= 12) return isEn ? 'Heavy Lifter' : 'Żelazny Wojownik';
    if(lvl >= 7) return isEn ? 'Dedicated Athlete' : 'Zaawansowany Zawodnik';
    if(lvl >= 3) return isEn ? 'Gym Regular' : 'Bywalec Siłowni';
    return isEn ? 'Iron Rookie' : 'Początkujący (Rookie)';
  }

  function renderLevelView(ctx){
    const db = ctx.db, isEn = ctx.isEn, tag = ctx.tag, esc = ctx.esc, fmt = ctx.fmt;
    const state = getLevelState(db.logs || []);
    const rank = getRankTitle(state.level, isEn);

    const barHtml = tag('div', 'style="width:100%;height:14px;background:#0e131a;border:1px solid #2b3441;border-radius:99px;overflow:hidden;margin:12px 0 8px"',
      tag('div', 'style="width:' + state.pct + '%;height:100%;background:linear-gradient(90deg,#a3e635,#38bdf8);border-radius:99px;transition:.3s"', '')
    );

    const recentHtml = state.breakdown.length ? state.breakdown.slice(0, 15).map(function(item){
      const s = item.session, xp = item.xp;
      const isCut = xp.phase === 'cut';
      return tag('div', 'class="historyitem"',
        tag('div', 'class="row"',
          tag('strong', '', esc(s.planName || (isEn ? 'Workout' : 'Trening')) + ' ' + tag('span', 'class="muted" style="font-weight:400;font-size:12px"', '(' + fmt(s.date) + ')')) +
          tag('span', 'class="tag ' + (isCut ? 'blue' : '') + '"', '+' + xp.total + ' EXP')
        ) +
        tag('div', 'class="notice" style="margin-top:6px"',
          (isEn
            ? 'Mode: <b>' + (isCut ? 'CUT' : 'BULK') + '</b> • Volume: +' + xp.tonnage + ' XP • Reps: +' + xp.reps + ' XP • Cardio: +' + xp.cardio + ' XP • Bonus: +' + xp.base + ' XP'
            : 'Tryb: <b>' + (isCut ? 'REDUKCJA' : 'MASA') + '</b> • Tonaż: +' + xp.tonnage + ' XP • Powt.: +' + xp.reps + ' XP • Cardio: +' + xp.cardio + ' XP • Bonus: +' + xp.base + ' XP')
        )
      );
    }).join('') : tag('div', 'class="card muted"', isEn ? 'Finish your first workout to earn EXP and level up!' : 'Zakończ pierwszy trening, aby zdobyć punkty EXP i wbić wyższy poziom!');

    document.getElementById('view').innerHTML =
      tag('button', 'class="secondary back" onclick="home()"', isEn ? '← Back' : '← Wróć') +
      tag('div', 'class="eyebrow"', isEn ? 'CHARACTER PROGRESSION' : 'ROZWÓJ POSTACI') +
      tag('h1', '', isEn ? 'Level & EXP' : 'Poziom i EXP') +
      tag('section', 'class="hero"',
        tag('div', 'class="row"',
          tag('div', '',
            tag('div', 'style="font-size:12px;color:#9ba7b5;font-weight:800;letter-spacing:1px"', esc(rank.toUpperCase())) +
            tag('div', 'style="font-size:40px;font-weight:900;color:#a3e635;line-height:1.1;margin-top:4px"', 'LVL ' + state.level)
          ) +
          tag('span', 'class="tag"', state.totalExp.toLocaleString(isEn ? 'en-US' : 'pl-PL') + ' TOTAL EXP')
        ) +
        barHtml +
        tag('div', 'class="row" style="font-size:13px;color:#9ba7b5"',
          tag('span', '', state.expIntoLevel.toLocaleString(isEn ? 'en-US' : 'pl-PL') + ' / ' + state.reqForNext.toLocaleString(isEn ? 'en-US' : 'pl-PL') + ' EXP (' + state.pct + '%)') +
          tag('span', '', (isEn ? 'Next: LVL ' : 'Następny: LVL ') + (state.level + 1))
        )
      ) +
      tag('div', 'class="card"',
        tag('div', 'class="eyebrow"', isEn ? 'HOW EXP IS CALCULATED' : 'ZASADY NALICZANIA EXP') +
        tag('p', 'class="muted" style="margin:0 0 6px;font-size:13px"', isEn
          ? '💪 <b>Bulking Mode:</b> High EXP multiplier for heavy tonnage (1 XP / 15 kg) + reps & completion bonus.'
          : '💪 <b>Okres Masowy:</b> Wysoki mnożnik za ciężar i tonaż (1 XP / 15 kg) + powtórzenia oraz bonus za trening.') +
        tag('p', 'class="muted" style="margin:0;font-size:13px"', isEn
          ? '🔥 <b>Cutting Mode:</b> High EXP multiplier for cardio (22 XP / min) & high-rep endurance sets (5 XP / rep).'
          : '🔥 <b>Redukcja:</b> Wysoki mnożnik za cardio (22 XP / min) oraz wysoką liczbę powtórzeń (5 XP / powt.).')
      ) +
      tag('div', 'class="section"',
        tag('h2', '', isEn ? 'EXP History per Workout' : 'Zdobyte EXP za treningi') +
        recentHtml
      );
  }

  return {
    analyzeSessionAdvanced: analyzeSessionAdvanced,
    renderCalorieTool: renderCalorieTool,
    renderLevelView: renderLevelView
  };
})();
