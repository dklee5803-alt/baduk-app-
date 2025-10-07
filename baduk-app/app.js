(async function(){
  // Firebase 모듈 동적 로드 (optional)
  const { firebaseEnabled, firebaseConfig } = await import('./firebase-config.js');
  let app, db;
  if(firebaseEnabled){
    const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
    const { getFirestore, doc, getDoc, setDoc, updateDoc, deleteField } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    // 간단한 래퍼 저장
    window.__fire = { doc, getDoc, setDoc, updateDoc, deleteField, db };
  }

  const photoInput = document.getElementById('photoInput');
  const photoPreview = document.getElementById('photoPreview');
  const myName = document.getElementById('myName');
  const myAddress = document.getElementById('myAddress');
  const myRank = document.getElementById('myRank');
  const saveProfileBtn = document.getElementById('saveProfile');
  const clearProfileBtn = document.getElementById('clearProfile');

  const opponentNameInput = document.getElementById('opponentNameInput');
  const opponentResult = document.getElementById('opponentResult');
  const opponentHints = document.getElementById('opponentHints');

  const opponentForm = document.getElementById('opponentForm');
  const newOpponentName = document.getElementById('newOpponentName');
  const newOpponentRegion = document.getElementById('newOpponentRegion');
  const newOpponentRank = document.getElementById('newOpponentRank');
  const deleteOpponentBtn = document.getElementById('deleteOpponent');
  const opponentsTableBody = document.querySelector('#opponentsTable tbody');
  const handicapResult = document.getElementById('handicapResult');

  const STORAGE_KEYS = {
    profile: 'baduk.profile',
    opponents: 'baduk.opponents'
  };

  async function readProfile(){
    if(!firebaseEnabled){
      try{ return JSON.parse(localStorage.getItem(STORAGE_KEYS.profile) || '{}'); }catch{ return {}; }
    }
    const { doc, getDoc, db } = window.__fire;
    const userId = getUserId();
    const snap = await getDoc(doc(db, 'users', userId));
    return snap.exists() ? snap.data() : {};
  }

  async function writeProfile(profile){
    if(!firebaseEnabled){
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      return;
    }
    const { doc, setDoc, db } = window.__fire;
    const userId = getUserId();
    await setDoc(doc(db, 'users', userId), profile, { merge: true });
  }

  function getUserId(){
    let userId = localStorage.getItem('baduk.userId');
    if(!userId){
      userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('baduk.userId', userId);
    }
    return userId;
  }

  async function readOpponents(){
    if(!firebaseEnabled){
      try{ return JSON.parse(localStorage.getItem(STORAGE_KEYS.opponents) || '{}'); }catch{ return {}; }
    }
    const { collection, getDocs, db } = window.__fire;
    const opponentsSnap = await getDocs(collection(db, 'opponents'));
    const opponents = {};
    opponentsSnap.forEach(doc => {
      const data = doc.data();
      opponents[data.name] = { region: data.region, rank: data.rank };
    });
    return opponents;
  }

  async function writeOpponents(map){
    if(!firebaseEnabled){
      localStorage.setItem(STORAGE_KEYS.opponents, JSON.stringify(map));
      return;
    }
    // Firebase에서는 읽기 전용으로 사용 (관리자가 직접 추가)
    console.log('상대방 정보는 Firebase 콘솔에서 직접 관리하세요');
  }

  function setPreview(src){
    if(src){
      photoPreview.src = src;
      photoPreview.style.visibility = 'visible';
    }else{
      photoPreview.removeAttribute('src');
      photoPreview.style.visibility = 'hidden';
    }
  }

  async function loadInitial(){
    const profile = await readProfile();
    myName.value = profile.name || '';
    myAddress.value = profile.address || '';
    myRank.value = profile.rank || '';
    setPreview(profile.photoDataUrl || '');

    await refreshOpponentsUI();
  }

  async function refreshOpponentsUI(){
    const map = await readOpponents();
    // hints
    opponentHints.innerHTML = '';
    Object.keys(map).sort().forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opponentHints.appendChild(opt);
    });

    // table
    opponentsTableBody.innerHTML = '';
    Object.entries(map).sort(([a],[b]) => a.localeCompare(b)).forEach(([name, data]) => {
      const tr = document.createElement('tr');
      const nameTd = document.createElement('td');
      const regionTd = document.createElement('td');
      const rankTd = document.createElement('td');
      const actionTd = document.createElement('td');
      
      nameTd.textContent = name;
      regionTd.textContent = data.region || '';
      rankTd.textContent = data.rank || '';
      
      const editBtn = document.createElement('button');
      editBtn.className = 'button';
      editBtn.textContent = '선택';
      editBtn.addEventListener('click', () => {
        newOpponentName.value = name;
        newOpponentRegion.value = data.region || '';
        newOpponentRank.value = data.rank || '';
        opponentNameInput.value = name;
        lookupOpponent();
      });
      actionTd.appendChild(editBtn);
      actionTd.className = 'row-actions';
      
      tr.appendChild(nameTd);
      tr.appendChild(regionTd);
      tr.appendChild(rankTd);
      tr.appendChild(actionTd);
      opponentsTableBody.appendChild(tr);
    });
  }

  function dataUrlFromFile(file){
    return new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function onPhotoChange(e){
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    const dataUrl = await dataUrlFromFile(file);
    setPreview(dataUrl);
  }

  async function saveProfile(){
    const profile = {
      name: myName.value.trim(),
      address: myAddress.value.trim(),
      rank: myRank.value.trim(),
      photoDataUrl: photoPreview.getAttribute('src') || ''
    };
    await writeProfile(profile);
    flash(opponentResult, '프로필이 저장되었습니다');
  }

  function clearProfile(){
    myName.value = '';
    myAddress.value = '';
    myRank.value = '';
    setPreview('');
    writeProfile({});
  }

  async function lookupOpponent(){
    const name = opponentNameInput.value.trim();
    if(!name){
      opponentResult.textContent = '상대방 정보가 여기 표시됩니다';
      handicapResult.textContent = '대국 치수가 여기 표시됩니다';
      return;
    }
    const map = await readOpponents();
    const opponent = map[name];
    if(opponent){
      const region = opponent.region || '';
      const rank = opponent.rank || '';
      const displayText = region ? `${name}, ${region}, ${rank}` : `${name}, ${rank}`;
      opponentResult.textContent = displayText;
      
      // 대국 치수 계산
      calculateHandicap(rank);
    } else {
      opponentResult.textContent = `${name}: 등록된 정보 없음`;
      handicapResult.textContent = '대국 치수가 여기 표시됩니다';
    }
  }

  async function upsertOpponent(e){
    e.preventDefault();
    if(firebaseEnabled){
      flash(opponentResult, '상대방 정보는 Firebase 콘솔에서 관리하세요');
      return;
    }
    const name = newOpponentName.value.trim();
    const region = newOpponentRegion.value.trim();
    const rank = newOpponentRank.value.trim();
    if(!name || !rank) return;
    const map = await readOpponents();
    map[name] = { region, rank };
    await writeOpponents(map);
    await refreshOpponentsUI();
    flash(opponentResult, `${name} 저장됨`);
    if(opponentNameInput.value.trim() === name){
      await lookupOpponent();
    }
  }

  async function deleteOpponent(){
    const name = newOpponentName.value.trim();
    if(!name) return;
    if(firebaseEnabled){
      flash(opponentResult, '상대방 정보는 Firebase 콘솔에서 관리하세요');
      return;
    }
    const map = await readOpponents();
    if(map[name]){
      delete map[name];
      await writeOpponents(map);
      await refreshOpponentsUI();
      flash(opponentResult, `${name} 삭제됨`);
      if(opponentNameInput.value.trim() === name){
        await lookupOpponent();
      }
    }
  }

  function parseRank(rankStr){
    if(!rankStr) return 0;
    const match = rankStr.match(/(\d+(?:\.\d+)?)(단|급)/);
    if(!match) return 0;
    const num = parseFloat(match[1]);
    const type = match[2];
    return type === '단' ? num : -num;
  }

  function calculateHandicap(opponentRank){
    const myRankStr = myRank.value.trim();
    if(!myRankStr || !opponentRank){
      handicapResult.textContent = '내 급수와 상대 급수를 모두 입력해주세요';
      return;
    }
    
    const myRankNum = parseRank(myRankStr);
    const opponentRankNum = parseRank(opponentRank);
    const difference = myRankNum - opponentRankNum;
    
    if(difference === 0){
      handicapResult.textContent = '호선으로 두세요';
    } else if(difference > 0){
      // 내가 더 강한 경우 - 상대에게 덤을 줘야 함
      const points = Math.floor(difference);
      const komi = difference - points;
      if(komi === 0){
        handicapResult.textContent = `${points}점 깔아주고 두세요`;
      } else {
        handicapResult.textContent = `${points}점 깔아주고 덤${Math.round(komi * 10)}개 주세요`;
      }
    } else {
      // 상대가 더 강한 경우 - 내가 덤을 받아야 함
      const points = Math.floor(-difference);
      const komi = -difference - points;
      if(komi === 0){
        handicapResult.textContent = `${points}점 깔고 두세요`;
      } else {
        handicapResult.textContent = `${points}점 깔고 덤${Math.round(komi * 10)}개 받으세요`;
      }
    }
  }

  function flash(el, text){
    el.textContent = text;
    el.style.transition = 'none';
    el.style.opacity = '1';
    requestAnimationFrame(()=>{
      el.style.transition = 'opacity 1.2s ease';
      el.style.opacity = '0.2';
      setTimeout(()=>{
        el.style.opacity = '1';
      }, 1200);
    });
  }

  // Events
  photoInput.addEventListener('change', onPhotoChange);
  saveProfileBtn.addEventListener('click', saveProfile);
  clearProfileBtn.addEventListener('click', clearProfile);
  opponentNameInput.addEventListener('input', lookupOpponent);
  opponentForm.addEventListener('submit', upsertOpponent);
  deleteOpponentBtn.addEventListener('click', deleteOpponent);

  // init
  loadInitial();
})();


