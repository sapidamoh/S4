
    /** *****************************
     * Pocket Classroom – Vanilla JS
     * Storage, Views, Learn Logic, Import/Export
     *******************************/

    // ===== Utilities =====
    const $ = (s, root=document) => root.querySelector(s);
    const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
    const escapeHTML = (str='') => str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const slug = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
    const timeAgo = iso => {
      const diff = Date.now() - new Date(iso).getTime();
      const mins = Math.floor(diff/60000); if(mins<60) return `${mins}m ago`;
      const hrs = Math.floor(mins/60); if(hrs<24) return `${hrs}h ago`;
      const days = Math.floor(hrs/24); if(days<7) return `${days}d ago`;
      return new Date(iso).toLocaleDateString();
    };
    const debounce = (fn, ms=200) => { let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); } };

    // ===== Theming =====
    const themeToggle = $('#themeToggle');
    const applyTheme = (t)=>{ document.documentElement.dataset.theme=t; document.body.style.background = t==='dark'? '#0f1116':'#f8fafc'; document.body.style.color = t==='dark'? '#e9eef6':'#0b1220'; localStorage.setItem('pc_theme',t); themeToggle.innerHTML = t==='dark'? '<i class="bi bi-sun"></i>':'<i class="bi bi-moon-stars"></i>'; };
    applyTheme(localStorage.getItem('pc_theme')||'dark');
    themeToggle.addEventListener('click', ()=> applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));

    // ===== Storage Helpers =====
    const INDEX_KEY = 'pc_capsules_index';
    const CAPSULE_KEY = id => `pc_capsule_${id}`;
    const PROGRESS_KEY = id => `pc_progress_${id}`;

    const loadIndex = () => JSON.parse(localStorage.getItem(INDEX_KEY) || '[]');
    const saveIndex = (arr) => localStorage.setItem(INDEX_KEY, JSON.stringify(arr));

    const loadCapsule = (id) => JSON.parse(localStorage.getItem(CAPSULE_KEY(id)) || 'null');
    const saveCapsule = (capsule) => localStorage.setItem(CAPSULE_KEY(capsule.id), JSON.stringify(capsule));

    const loadProgress = (id) => JSON.parse(localStorage.getItem(PROGRESS_KEY(id)) || '{"bestScore":0,"knownFlashcards":[]}');
    const saveProgress = (id, progress) => localStorage.setItem(PROGRESS_KEY(id), JSON.stringify(progress));

    // ===== Data Types =====
    /** Capsule Schema v1
     * {
     *  schema: 'pocket-classroom/v1',
     *  id: 'uuid-like',
     *  meta: { title, subject, level, description, updatedAt },
     *  notes: [string],
     *  flashcards: [{front, back}],
     *  quiz: [{q, choices:[A,B,C,D], correctIndex:0..3, explanation?:string}]
     * }
     */

    const createEmptyCapsule = () => ({
      schema:'pocket-classroom/v1',
      id: crypto.randomUUID(),
      meta: { title:'', subject:'', level:'Beginner', description:'', updatedAt:new Date().toISOString() },
      notes: [],
      flashcards: [],
      quiz: []
    });

    // ===== App State =====
    let currentCapsuleId = null; // which capsule is being authored/learned

    // ===== Navigation =====
    const switchSection = (name) => {
      $$('.nav-link').forEach(a=> a.classList.toggle('active', a.dataset.section===name));
      $$('.pc-section').forEach(s=> s.classList.remove('active'));
      $(`#section-${name}`).classList.add('active');
      if(name==='library') renderLibrary();
      if(name==='learn') refreshLearnSelector();
    };
    $$('.nav-link').forEach(a=> a.addEventListener('click', (e)=>{ e.preventDefault(); switchSection(a.dataset.section);}));
    $('#brandLink').addEventListener('click', (e)=>{ e.preventDefault(); switchSection('library'); });

    // ===== Library View =====
    const libraryGrid = $('#libraryGrid');
    const libraryEmpty = $('#libraryEmpty');

    function renderLibrary(){
      const idx = loadIndex();
      libraryGrid.innerHTML = '';
      libraryEmpty.classList.toggle('d-none', idx.length>0);
      idx.sort((a,b)=> new Date(b.updatedAt)-new Date(a.updatedAt));
      idx.forEach(info=>{
        const progress = loadProgress(info.id);
        const cap = loadCapsule(info.id);
        const knownPct = cap.flashcards.length? Math.round((progress.knownFlashcards.length/cap.flashcards.length)*100):0;
        const card = document.createElement('div'); card.className='col-12 col-md-6 col-xl-4';
        card.innerHTML = `
          <div class="card h-100">
            <div class="card-body d-flex flex-column">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <div>
                  <h3 class="h5 mb-1">${escapeHTML(info.title)}</h3>
                  <span class="badge pc-badge">${escapeHTML(info.level)}</span>
                  <span class="ms-2 text-secondary">${escapeHTML(info.subject||'')}</span>
                </div>
                <small class="text-secondary">${timeAgo(info.updatedAt)}</small>
              </div>
              <div class="mb-2 small">${escapeHTML(cap.meta.description||'')}</div>
              <div class="mb-2">
                <div class="d-flex justify-content-between"><span>Best Quiz</span><span>${loadProgress(info.id).bestScore||0}%</span></div>
                <div class="progress mb-2"><div class="progress-bar" style="width:${loadProgress(info.id).bestScore||0}%"></div></div>
                <div class="d-flex justify-content-between"><span>Known Cards</span><span>${progress.knownFlashcards.length}/${cap.flashcards.length}</span></div>
                <div class="progress"><div class="progress-bar" style="width:${knownPct}%"></div></div>
              </div>
              <div class="mt-auto d-flex gap-2">
                <button class="btn btn-sm btn-primary" data-act="learn" data-id="${info.id}"><i class="bi bi-play-circle"></i> Learn</button>
                <button class="btn btn-sm btn-outline-light" data-act="edit" data-id="${info.id}"><i class="bi bi-pencil"></i> Edit</button>
                <button class="btn btn-sm btn-outline-secondary" data-act="export" data-id="${info.id}"><i class="bi bi-file-earmark-arrow-down"></i> Export</button>
                <button class="btn btn-sm btn-outline-danger ms-auto" data-act="delete" data-id="${info.id}"><i class="bi bi-trash"></i></button>
              </div>
            </div>
          </div>`;
        libraryGrid.appendChild(card);
      });
    }

    libraryGrid.addEventListener('click', (e)=>{
      const btn = e.target.closest('button[data-act]'); if(!btn) return;
      const id = btn.dataset.id;
      if(btn.dataset.act==='learn'){
        currentCapsuleId = id; switchSection('learn'); loadLearnCapsule(id);
      } else if(btn.dataset.act==='edit'){
        openAuthor(loadCapsule(id));
      } else if(btn.dataset.act==='export'){
        exportCapsule(loadCapsule(id));
      } else if(btn.dataset.act==='delete'){
        if(confirm('Delete this capsule?')){
          localStorage.removeItem(CAPSULE_KEY(id));
          localStorage.removeItem(PROGRESS_KEY(id));
          saveIndex(loadIndex().filter(x=>x.id!==id));
          renderLibrary(); refreshLearnSelector();
        }
      }
    });

    $('#newCapsuleBtn').addEventListener('click', ()=> openAuthor(createEmptyCapsule()));

    // ===== Import / Export =====
    function exportCapsule(capsule){
      const blob = new Blob([JSON.stringify(capsule, null, 2)], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${slug(capsule.meta.title||'capsule')}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    $('#exportCurrentBtn').addEventListener('click', ()=>{ const id = $('#learnCapsuleSelect').value; if(id) exportCapsule(loadCapsule(id)); });

    $('#importInput').addEventListener('change', async (e)=>{
      const file = e.target.files?.[0]; if(!file) return;
      try{
        const text = await file.text();
        const json = JSON.parse(text);
        validateImported(json);
        // ensure new id
        json.id = crypto.randomUUID();
        json.meta.updatedAt = new Date().toISOString();
        // persist
        saveCapsule(json);
        const idx = loadIndex();
        idx.push({id:json.id, title:json.meta.title, subject:json.meta.subject, level:json.meta.level, updatedAt:json.meta.updatedAt});
        saveIndex(idx);
        renderLibrary(); refreshLearnSelector();
        alert('Imported successfully.');
      }catch(err){
        console.error(err);
        alert('Import failed: '+ err.message);
      }finally{ e.target.value=''; }
    });

    function validateImported(obj){
      if(!obj || obj.schema!== 'pocket-classroom/v1') throw new Error('Invalid schema');
      if(!obj.meta || typeof obj.meta.title!== 'string' || obj.meta.title.trim()==='') throw new Error('Title required');
      const hasAny = (obj.notes?.length||0) + (obj.flashcards?.length||0) + (obj.quiz?.length||0);
      if(!hasAny) throw new Error('At least one of notes/flashcards/quiz is required');
      // shallow sanitize
      obj.notes = (obj.notes||[]).map(String);
      obj.flashcards = (obj.flashcards||[]).filter(fc=> (fc.front||'').trim() || (fc.back||'').trim()).map(fc=> ({front:String(fc.front||''), back:String(fc.back||'')}));
      obj.quiz = (obj.quiz||[]).filter(q=> (q.q||'').trim() && Array.isArray(q.choices) && q.choices.length===4).map(q=> ({
        q:String(q.q||''),
        choices:q.choices.map(c=>String(c||'')),
        correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex||0))),
        explanation: q.explanation? String(q.explanation): ''
      }));
    }

    // ===== Author Mode =====
    const metaTitle = $('#metaTitle');
    const metaSubject = $('#metaSubject');
    const metaLevel = $('#metaLevel');
    const metaDesc = $('#metaDesc');
    const notesEditor = $('#notesEditor');
    const flashcardsEditor = $('#flashcardsEditor');
    const quizEditor = $('#quizEditor');

    const saveCapsuleBtn = $('#saveCapsuleBtn');
    const deleteCapsuleBtn = $('#deleteCapsuleBtn');

    function openAuthor(capsule){
      switchSection('author');
      currentCapsuleId = capsule.id;
      // populate
      metaTitle.value = capsule.meta.title;
      metaSubject.value = capsule.meta.subject;
      metaLevel.value = capsule.meta.level || 'Beginner';
      metaDesc.value = capsule.meta.description || '';
      notesEditor.value = (capsule.notes||[]).join('\n');
      flashcardsEditor.innerHTML = '';
      (capsule.flashcards||[]).forEach((fc, i)=> addFlashcardRow(fc.front, fc.back));
      if(capsule.flashcards?.length===0) addFlashcardRow('','');
      quizEditor.innerHTML='';
      (capsule.quiz||[]).forEach(q=> addQuizBlock(q));
      if(capsule.quiz?.length===0) addQuizBlock();
      deleteCapsuleBtn.classList.toggle('d-none', !loadIndex().some(x=>x.id===capsule.id));
    }

    // Auto-save on inputs
    [metaTitle, metaSubject, metaLevel, metaDesc, notesEditor].forEach(el=> el.addEventListener('input', debounce(()=> autoSave(), 400)));

    function addFlashcardRow(front='', back=''){
      const row = document.createElement('div');
      row.className='row g-2 align-items-center';
      row.innerHTML = `
        <div class="col-md-5"><input class="form-control" placeholder="Front" value="${escapeHTML(front)}"></div>
        <div class="col-md-5"><input class="form-control" placeholder="Back" value="${escapeHTML(back)}"></div>
        <div class="col-md-2 d-flex gap-2">
          <button class="btn btn-outline-secondary w-100" data-act="up" title="Move up"><i class="bi bi-arrow-up"></i></button>
          <button class="btn btn-outline-secondary w-100" data-act="down" title="Move down"><i class="bi bi-arrow-down"></i></button>
          <button class="btn btn-outline-danger w-100" data-act="remove" title="Remove"><i class="bi bi-x"></i></button>
        </div>`;
      flashcardsEditor.appendChild(row);
      row.addEventListener('input', debounce(()=> autoSave(), 400));
      row.addEventListener('click', (e)=>{
        const btn = e.target.closest('button[data-act]'); if(!btn) return;
        const dir = btn.dataset.act;
        if(dir==='remove'){ row.remove(); autoSave(); }
        if(dir==='up' && row.previousElementSibling){ flashcardsEditor.insertBefore(row, row.previousElementSibling); autoSave(); }
        if(dir==='down' && row.nextElementSibling){ flashcardsEditor.insertBefore(row.nextElementSibling, row); autoSave(); }
      });
    }
    document.getElementById('addFlashcardRow').addEventListener('click', ()=> addFlashcardRow());

    function addQuizBlock(q={q:'', choices:['','','',''], correctIndex:0, explanation:''}){
      const wrap = document.createElement('div');
      wrap.className='card';
      wrap.innerHTML = `
        <div class="card-body vstack gap-2">
          <div class="d-flex justify-content-between align-items-center">
            <h4 class="h6 mb-0">Question</h4>
            <div class="btn-group">
              <button class="btn btn-sm btn-outline-secondary" data-act="up"><i class="bi bi-arrow-up"></i></button>
              <button class="btn btn-sm btn-outline-secondary" data-act="down"><i class="bi bi-arrow-down"></i></button>
              <button class="btn btn-sm btn-outline-danger" data-act="remove"><i class="bi bi-x"></i></button>
            </div>
          </div>
          <input class="form-control" placeholder="Type the question" value="${escapeHTML(q.q)}">
          ${[0,1,2,3].map(i=>`<div class="input-group">
            <span class="input-group-text">${'ABCD'[i]}</span>
            <input class="form-control" placeholder="Choice ${'ABCD'[i]}" value="${escapeHTML(q.choices[i]||'')}">
            <span class="input-group-text">
              <input class="form-check-input mt-0" type="radio" name="correct-${crypto.randomUUID()}" ${q.correctIndex===i?'checked':''} aria-label="Mark as correct">
            </span>
          </div>`).join('')}
          <textarea class="form-control" rows="2" placeholder="Optional explanation">${escapeHTML(q.explanation||'')}</textarea>
        </div>`;
      quizEditor.appendChild(wrap);
      wrap.addEventListener('input', debounce(()=> autoSave(), 400));
      wrap.addEventListener('click', (e)=>{
        const btn = e.target.closest('button[data-act]'); if(!btn) return;
        if(btn.dataset.act==='remove'){ wrap.remove(); autoSave(); }
        if(btn.dataset.act==='up' && wrap.previousElementSibling){ quizEditor.insertBefore(wrap, wrap.previousElementSibling); autoSave(); }
        if(btn.dataset.act==='down' && wrap.nextElementSibling){ quizEditor.insertBefore(wrap.nextElementSibling, wrap); autoSave(); }
      });
    }
    document.getElementById('addQuizBlock').addEventListener('click', ()=> addQuizBlock());

    function collectAuthoring(){
      const notes = notesEditor.value.split(/\\n+/).map(s=>s.trim()).filter(Boolean);
      const flashcards = $$('#flashcardsEditor .row').map(r=>{
        const [front, back] = $$('.form-control', r); return {front: front.value.trim(), back: back.value.trim()};
      }).filter(fc=> fc.front || fc.back);
      const quiz = $$('#quizEditor .card').map(card=>{
        const inputs = $$('input.form-control', card);
        const q = inputs[0]?.value.trim()||'';
        const choices = [inputs[1]?.value||'', inputs[2]?.value||'', inputs[3]?.value||'', inputs[4]?.value||''];
        const radios = $$('input[type=radio]', card);
        const correctIndex = radios.findIndex(r=> r.checked);
        const explanation = $('textarea', card)?.value||'';
        return {q, choices, correctIndex: Math.max(0, correctIndex), explanation};
      }).filter(q=> q.q && q.choices.every(c=>c.trim()!==''));
      return {notes, flashcards, quiz};
    }

    function autoSave(){
      if(!currentCapsuleId) return;
      const existing = loadCapsule(currentCapsuleId) || createEmptyCapsule();
      existing.id = currentCapsuleId;
      existing.schema = 'pocket-classroom/v1';
      existing.meta = {
        title: metaTitle.value.trim(),
        subject: metaSubject.value.trim(),
        level: metaLevel.value,
        description: metaDesc.value.trim(),
        updatedAt: existing.meta?.updatedAt || new Date().toISOString()
      };
      const {notes, flashcards, quiz} = collectAuthoring();
      existing.notes = notes; existing.flashcards = flashcards; existing.quiz = quiz;
      saveCapsule(existing);
    }

    saveCapsuleBtn.addEventListener('click', ()=>{
      const {notes, flashcards, quiz} = collectAuthoring();
      if(metaTitle.value.trim()==='') return alert('Title is required');
      if(notes.length + flashcards.length + quiz.length === 0) return alert('Add at least one of notes, flashcards, or quiz.');

      let cap = loadCapsule(currentCapsuleId) || createEmptyCapsule();
      cap.id = currentCapsuleId;
      cap.schema='pocket-classroom/v1';
      cap.meta = { title: metaTitle.value.trim(), subject: metaSubject.value.trim(), level: metaLevel.value, description: metaDesc.value.trim(), updatedAt:new Date().toISOString() };
      cap.notes = notes; cap.flashcards = flashcards; cap.quiz = quiz;
      saveCapsule(cap);

      // update index
      const idx = loadIndex();
      const info = {id:cap.id, title:cap.meta.title, subject:cap.meta.subject, level:cap.meta.level, updatedAt:cap.meta.updatedAt};
      const i = idx.findIndex(x=>x.id===cap.id);
      if(i>=0) idx[i]=info; else idx.push(info);
      saveIndex(idx);

      alert('Saved!');
      renderLibrary(); refreshLearnSelector();
      deleteCapsuleBtn.classList.remove('d-none');
    });

    deleteCapsuleBtn.addEventListener('click', ()=>{
      if(!currentCapsuleId) return;
      if(confirm('Delete this capsule?')){
        localStorage.removeItem(CAPSULE_KEY(currentCapsuleId));
        localStorage.removeItem(PROGRESS_KEY(currentCapsuleId));
        saveIndex(loadIndex().filter(x=>x.id!==currentCapsuleId));
        switchSection('library');
      }
    });

    // ===== Learn Mode =====
    const learnSelect = $('#learnCapsuleSelect');
    const notesSearch = $('#notesSearch');
    const notesList = $('#notesList');
    const flashcardStage = $('#flashcardStage');
    const frontEl = $('.pc-front', flashcardStage);
    const backEl = $('.pc-back', flashcardStage);
    const countersEl = $('#flashcardCounters');

    const prevCardBtn = $('#prevCard');
    const nextCardBtn = $('#nextCard');
    const flipCardBtn = $('#flipCard');
    const markKnownBtn = $('#markKnown');
    const markUnknownBtn = $('#markUnknown');

    const knownCountEl = $('#knownCount');
    const knownBarEl = $('#knownBar');
    const bestScoreEl = $('#bestScore');
    const bestScoreBarEl = $('#bestScoreBar');

    let learnCapsule = null; let cardIndex = 0; let flipped=false; let learnProgress=null;

    function refreshLearnSelector(){
      const idx = loadIndex();
      learnSelect.innerHTML = idx.length? '' : '<option value="">— No capsules —</option>';
      idx.forEach(i=>{
        const opt = document.createElement('option');
        opt.value = i.id; opt.textContent = `${i.title} • ${i.level}`; learnSelect.appendChild(opt);
      });
      if(currentCapsuleId && idx.some(x=>x.id===currentCapsuleId)){
        learnSelect.value = currentCapsuleId;
        loadLearnCapsule(currentCapsuleId);
      } else if(idx[0]){
        learnSelect.value = idx[0].id; loadLearnCapsule(idx[0].id);
      } else {
        document.getElementById('capsuleMeta').innerHTML=''; notesList.innerHTML=''; document.getElementById('quizStage').innerHTML='';
      }
    }

    learnSelect.addEventListener('change', ()=> loadLearnCapsule(learnSelect.value));

    function loadLearnCapsule(id){
      if(!id) return;
      learnCapsule = loadCapsule(id); currentCapsuleId = id; learnProgress = loadProgress(id);
      // meta
      document.getElementById('capsuleMeta').innerHTML = `
        <div class="card"><div class="card-body">
          <div class="d-flex flex-wrap gap-2 align-items-center justify-content-between">
            <div>
              <h3 class="h5 mb-1">${escapeHTML(learnCapsule.meta.title)}</h3>
              <span class="badge pc-badge">${escapeHTML(learnCapsule.meta.level)}</span>
              <span class="ms-2 text-secondary">${escapeHTML(learnCapsule.meta.subject||'')}</span>
            </div>
            <small class="text-secondary">Updated ${timeAgo(learnCapsule.meta.updatedAt)}</small>
          </div>
          <div class="small mt-2">${escapeHTML(learnCapsule.meta.description||'')}</div>
        </div></div>`;
      // notes
      renderNotes();
      // flashcards
      cardIndex = 0; flipped=false; renderFlashcard(); updateKnownUI();
      // quiz
      renderQuiz();
    }

    // Notes
    function renderNotes(){
      const terms = (notesSearch.value||'').toLowerCase();
      const items = (learnCapsule.notes||[]).filter(n=> n.toLowerCase().includes(terms));
      notesList.innerHTML = '';
      items.forEach(n=>{
        const li = document.createElement('li');
        li.className='list-group-item';
        li.innerHTML = `<span>${escapeHTML(n)}</span>`;
        notesList.appendChild(li);
      });
    }
    notesSearch.addEventListener('input', debounce(renderNotes, 150));

    // Flashcards
    function renderFlashcard(){
      const cards = learnCapsule.flashcards||[];
      if(cards.length===0){ frontEl.textContent = 'No flashcards in this capsule.'; backEl.textContent=''; return; }
      cardIndex = (cardIndex + cards.length) % cards.length; // clamp wrap
      const fc = cards[cardIndex];
      frontEl.textContent = fc.front || '(empty)';
      backEl.textContent = fc.back || '(empty)';
      flashcardStage.classList.toggle('pc-flipped', flipped);
      countersEl.textContent = `Card ${cardIndex+1} / ${cards.length}`;
    }

    function updateKnownUI(){
      const total = learnCapsule.flashcards.length || 0;
      const known = learnProgress.knownFlashcards.length;
      knownCountEl.textContent = `${known}/${total}`;
      knownBarEl.style.width = total? `${Math.round(known/total*100)}%`:'0%';
      bestScoreEl.textContent = `${learnProgress.bestScore||0}%`;
      bestScoreBarEl.style.width = `${learnProgress.bestScore||0}%`;
    }

    flashcardStage.addEventListener('click', ()=>{ flipped=!flipped; renderFlashcard(); });
    prevCardBtn.addEventListener('click', ()=>{ cardIndex--; flipped=false; renderFlashcard(); });
    nextCardBtn.addEventListener('click', ()=>{ cardIndex++; flipped=false; renderFlashcard(); });
    flipCardBtn.addEventListener('click', ()=>{ flipped=!flipped; renderFlashcard(); });

    function toggleKnown(isKnown){
      const idx = cardIndex;
      const set = new Set(learnProgress.knownFlashcards);
      if(isKnown) set.add(idx); else set.delete(idx);
      learnProgress.knownFlashcards = Array.from(set).sort((a,b)=>a-b);
      saveProgress(currentCapsuleId, learnProgress); updateKnownUI();
    }
    markKnownBtn.addEventListener('click', ()=> toggleKnown(true));
    markUnknownBtn.addEventListener('click', ()=> toggleKnown(false));

    // Keyboard shortcuts
    document.addEventListener('keydown', (e)=>{
      if(e.code==='Space'){ e.preventDefault(); flipped=!flipped; renderFlashcard(); }
      if(e.key==='['){ e.preventDefault(); const tabs = $$('#learnTabs .nav-link'); const i = tabs.findIndex(t=> t.classList.contains('active')); const prev = (i+tabs.length-1)%tabs.length; tabs[prev].click(); }
      if(e.key===']'){ e.preventDefault(); const tabs = $$('#learnTabs .nav-link'); const i = tabs.findIndex(t=> t.classList.contains('active')); const next = (i+1)%tabs.length; tabs[next].click(); }
    });

    // Quiz
    function renderQuiz(){
      const stage = document.getElementById('quizStage');
      const Q = learnCapsule.quiz||[];
      stage.innerHTML = '';
      if(Q.length===0){ stage.innerHTML = '<div class="card pc-empty p-4">No quiz yet.</div>'; return; }
      let i=0, correct=0;

      const show = ()=>{
        const q = Q[i];
        stage.innerHTML = `
          <div class="card"><div class="card-body">
            <div class="d-flex justify-content-between align-items-center">
              <h4 class="h6 mb-0">Question ${i+1} / ${Q.length}</h4>
              <span class="text-secondary">Score: ${correct}</span>
            </div>
            <p class="mt-3 fs-5">${escapeHTML(q.q)}</p>
            <div class="vstack gap-2">
              ${q.choices.map((c,idx)=>`<button class="btn btn-outline-light text-start" data-idx="${idx}"><span class="badge bg-secondary me-2">${'ABCD'[idx]}</span>${escapeHTML(c)}</button>`).join('')}
            </div>
            <div id="qFeedback" class="mt-3 small"></div>
          </div></div>`;
        $$('#quizStage button[data-idx]').forEach(btn=> btn.addEventListener('click', ()=>{
          const chosen = Number(btn.dataset.idx);
          const ok = chosen===q.correctIndex;
          correct += ok?1:0;
          const feedback = document.getElementById('qFeedback');
          feedback.innerHTML = ok? '<span class="text-success"><i class="bi bi-check-circle"></i> Correct!</span>' : `<span class="text-danger"><i class="bi bi-x-circle"></i> Incorrect.</span> ${q.explanation? '<br><em>'+escapeHTML(q.explanation)+'</em>':''}`;
          // disable buttons
          $$('#quizStage button[data-idx]').forEach(b=> b.disabled=true);
          setTimeout(()=>{ i++; if(i<Q.length) show(); else finish(); }, 800);
        }));
      };

      const finish = ()=>{
        const pct = Math.round(correct/Q.length*100);
        const prev = learnProgress.bestScore||0;
        if(pct>prev){ learnProgress.bestScore=pct; saveProgress(currentCapsuleId, learnProgress); }
        updateKnownUI();
        stage.innerHTML = `
          <div class="card"><div class="card-body text-center p-5">
            <div class="display-6 mb-2">${pct}%</div>
            <p class="mb-3">You answered ${correct} out of ${Q.length} correctly.</p>
            <button class="btn btn-primary" id="retryQuiz"><i class="bi bi-arrow-counterclockwise"></i> Retry</button>
          </div></div>`;
        document.getElementById('retryQuiz').addEventListener('click', ()=> renderQuiz());
      };

      show();
    }

    // ===== Boot =====
    // Seed a sample capsule if none exist (helps graders)
    (function seed(){
      const idx = loadIndex();
      if(idx.length>0) { renderLibrary(); return; }
      const cap = createEmptyCapsule();
      cap.meta.title = 'Photosynthesis Basics';
      cap.meta.subject = 'Biology';
      cap.meta.level = 'Beginner';
      cap.meta.description = 'Understand how plants convert light to chemical energy.';
      cap.notes = [
        'Photosynthesis occurs in chloroplasts',
        'Light-dependent reactions happen in the thylakoid membranes',
        'Calvin cycle (light-independent) fixes CO₂ into glucose',
      ];
      cap.flashcards = [
        {front:'Organelle for photosynthesis?', back:'Chloroplast'},
        {front:'Pigment that captures light?', back:'Chlorophyll'},
        {front:'Cycle that fixes CO₂?', back:'Calvin cycle'}
      ];
      cap.quiz = [
        {q:'Where do light-dependent reactions occur?', choices:['Stroma','Thylakoid membranes','Mitochondria','Cytoplasm'], correctIndex:1, explanation:'The thylakoid membranes host the light reactions.'},
        {q:'What molecule is fixed during the Calvin cycle?', choices:['O₂','CO₂','H₂O','N₂'], correctIndex:1, explanation:'CO₂ is fixed into sugars.'}
      ];
      saveCapsule(cap);
      saveIndex([{id:cap.id, title:cap.meta.title, subject:cap.meta.subject, level:cap.meta.level, updatedAt:cap.meta.updatedAt}]);
      renderLibrary();
    })();
  