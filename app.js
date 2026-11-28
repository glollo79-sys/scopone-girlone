(() => {
  const STORAGE_KEY = 'scopone_girlone_state_v2';
  const SHUFFLE_DURATION_MS = 450;

  let catalog = null;
  let isAnimating = false;
  let shuffleTimer = null;

  let state = {
    selectedDecks: [],
    selectedCategories: [],
    remaining: [],
    currentCard: null,
    discarded: [],
    historyStack: []
  };

  // Riferimenti DOM
  const el = {
    deckCounter: document.getElementById('deckCounter'),
    deckZone: document.getElementById('deckZone'),
    stack2: document.getElementById('stackLayer2'),
    stack3: document.getElementById('stackLayer3'),
    cardWrapper: document.getElementById('cardContainer'),
    imgBack: document.getElementById('imgCardBack'),
    imgFront: document.getElementById('imgCardFront'),
    emptyState: document.getElementById('emptyState'),
    stageHint: document.getElementById('stageHint'),
    btnPrimary: document.getElementById('btnPrimary'),
    btnUndo: document.getElementById('btnUndo'),
    btnShuffle: document.getElementById('btnShuffle'),
    btnHistory: document.getElementById('btnHistory'),
    btnCustom: document.getElementById('btnCustom'),
    btnRules: document.getElementById('btnRules'),
    historyList: document.getElementById('historyList'),
    previewImage: document.getElementById('previewImage'),
    deckCheckboxes: document.getElementById('deckCheckboxes'),
    categoryToggles: document.getElementById('categoryToggles'),
    customCount: document.getElementById('customCount'),
    btnApplyCustom: document.getElementById('btnApplyCustom')
  };

  // Fisher-Yates Shuffle
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getFilteredCards(deckIds, catIds) {
    const cards = [];
    for (const deck of catalog.decks) {
      if (!deckIds.includes(deck.id)) continue;
      for (const card of deck.cards) {
        if (catIds.includes(card.category)) {
          cards.push({ ...card, deckName: deck.name });
        }
      }
    }
    return cards;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* Ignora errori quota */ }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.remaining) && Array.isArray(parsed.discarded)) {
        state = parsed;
        return true;
      }
    } catch (_) { /* Ignora stato corrotto */ }
    return false;
  }

  function pushUndoSnapshot() {
    const snapshot = {
      remaining: [...state.remaining],
      currentCard: state.currentCard ? { ...state.currentCard } : null,
      discarded: [...state.discarded]
    };
    state.historyStack.push(snapshot);
    if (state.historyStack.length > 30) state.historyStack.shift();
  }

  function stopShuffleAnimation() {
    if (shuffleTimer) {
      clearTimeout(shuffleTimer);
      shuffleTimer = null;
    }
    el.deckZone.classList.remove('shuffling');
  }

  function triggerShuffleAnimation() {
    if (state.remaining.length === 0) return;
    el.cardWrapper.classList.remove('is-flipped', 'discarding');
    el.deckZone.classList.remove('shuffling');
    // Forza reflow per riavviare l'animazione anche su click ripetuti
    void el.deckZone.offsetWidth;
    el.deckZone.classList.add('shuffling');

    if (shuffleTimer) clearTimeout(shuffleTimer);
    shuffleTimer = setTimeout(() => {
      el.deckZone.classList.remove('shuffling');
      shuffleTimer = null;
    }, SHUFFLE_DURATION_MS);
  }

  function startNewDeck(animate = true) {
    const pool = getFilteredCards(state.selectedDecks, state.selectedCategories);
    state.remaining = shuffleArray(pool);
    state.currentCard = null;
    state.discarded = [];
    state.historyStack = [];
    saveState();

    render();
    if (animate) {
      triggerShuffleAnimation();
    } else {
      stopShuffleAnimation();
    }
  }

  function drawCard() {
    if (isAnimating || state.currentCard || state.remaining.length === 0) return;
    stopShuffleAnimation();
    pushUndoSnapshot();
    const next = state.remaining.pop();
    state.currentCard = next;
    el.imgFront.src = next.image;
    el.imgFront.alt = next.title;
    saveState();

    isAnimating = true;
    render();
    setTimeout(() => { isAnimating = false; }, 560);
  }

  function discardCurrentCard() {
    if (isAnimating || !state.currentCard) return;
    stopShuffleAnimation();
    pushUndoSnapshot();
    isAnimating = true;
    el.cardWrapper.classList.add('discarding');

    setTimeout(() => {
      state.discarded.unshift(state.currentCard);
      state.currentCard = null;
      saveState();

      // Reset istantaneo sul dorso per la prossima mano
      el.cardWrapper.classList.remove('is-flipped', 'discarding');
      render();
      setTimeout(() => { isAnimating = false; }, 80);
    }, 360);
  }

  function undoLastAction() {
    if (isAnimating || state.historyStack.length === 0) return;
    stopShuffleAnimation();
    const prev = state.historyStack.pop();
    state.remaining = prev.remaining;
    state.currentCard = prev.currentCard;
    state.discarded = prev.discarded;
    saveState();
    render();
  }

  function render() {
    const total = state.remaining.length + state.discarded.length + (state.currentCard ? 1 : 0);
    const leftCount = state.remaining.length;

    el.deckCounter.textContent = `Rimaste: ${leftCount} / ${total}`;
    el.btnUndo.disabled = state.historyStack.length === 0;

    // Gestione strati mazzetto
    el.stack2.classList.toggle('hidden', leftCount < 2);
    el.stack3.classList.toggle('hidden', leftCount < 5);

    const isEmpty = !state.currentCard && leftCount === 0;
    el.emptyState.classList.toggle('hidden', !isEmpty);
    el.cardWrapper.classList.toggle('hidden', isEmpty);

    if (isEmpty) {
      el.btnPrimary.textContent = 'Rimescola il Mazzo';
      el.stageHint.textContent = 'Partita finita: rimescola per ricominciare';
      return;
    }

    if (state.currentCard) {
      el.imgFront.src = state.currentCard.image;
      el.imgFront.alt = state.currentCard.title;
      el.cardWrapper.classList.add('is-flipped');
      el.btnPrimary.textContent = 'Scarta e Prossima Mano';
      el.stageHint.textContent = 'Carta attiva per questa smazzata';
    } else {
      el.cardWrapper.classList.remove('is-flipped');
      el.btnPrimary.textContent = 'Pesca Carta';
      el.stageHint.textContent = 'Tocca il mazzo per girare la Carta Evento';
    }
  }

  // MODALI
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  function renderHistoryModal() {
    el.historyList.innerHTML = '';
    if (state.discarded.length === 0) {
      el.historyList.innerHTML = '<p style="color:var(--text-muted);text-align:center;">Nessuna carta ancora scartata in questa serata.</p>';
      return;
    }
    for (const card of state.discarded) {
      const cat = catalog.categories[card.category] || { label: card.category, color: '#555' };
      const item = document.createElement('div');
      item.className = 'history-item';
      item.innerHTML = `
        <img class="history-thumb" src="${card.image}" alt="${card.title}" />
        <div class="history-meta">
          <span class="history-title">${card.title}</span>
          <span class="cat-chip" style="background:${cat.color}">${cat.label}</span>
        </div>
      `;
      item.addEventListener('click', () => {
        el.previewImage.src = card.image;
        el.previewImage.alt = card.title;
        openModal('modalPreview');
      });
      el.historyList.appendChild(item);
    }
  }

  // PARTITA PERSONALIZZATA
  let tempDecks = [];
  let tempCats = [];

  function renderCustomModal() {
    tempDecks = [...state.selectedDecks];
    tempCats = [...state.selectedCategories];

    el.deckCheckboxes.innerHTML = '';
    for (const deck of catalog.decks) {
      const label = document.createElement('label');
      label.className = 'deck-option';
      label.innerHTML = `
        <span><strong>${deck.name}</strong> (${deck.cards.length} carte)</span>
        <input type="checkbox" value="${deck.id}" ${tempDecks.includes(deck.id) ? 'checked' : ''} />
      `;
      label.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) tempDecks.push(deck.id);
        else tempDecks = tempDecks.filter(id => id !== deck.id);
        updateCustomCount();
      });
      el.deckCheckboxes.appendChild(label);
    }

    el.categoryToggles.innerHTML = '';
    for (const [key, cat] of Object.entries(catalog.categories)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = tempCats.includes(key);
      btn.className = `cat-pill ${isActive ? 'active' : ''}`;
      btn.textContent = cat.label;
      if (isActive) btn.style.background = cat.color;
      btn.addEventListener('click', () => {
        if (tempCats.includes(key)) {
          tempCats = tempCats.filter(c => c !== key);
          btn.classList.remove('active');
          btn.style.background = '';
        } else {
          tempCats.push(key);
          btn.classList.add('active');
          btn.style.background = cat.color;
        }
        updateCustomCount();
      });
      el.categoryToggles.appendChild(btn);
    }

    updateCustomCount();
  }

  function updateCustomCount() {
    const count = getFilteredCards(tempDecks, tempCats).length;
    el.customCount.textContent = `Carte selezionate: ${count}`;
    el.btnApplyCustom.disabled = count === 0;
  }

  // EVENT LISTENERS
  function bindEvents() {
    el.cardWrapper.addEventListener('click', () => {
      if (!state.currentCard) drawCard();
    });

    el.cardWrapper.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !state.currentCard) {
        e.preventDefault();
        drawCard();
      }
    });

    el.btnPrimary.addEventListener('click', () => {
      if (!state.currentCard && state.remaining.length === 0) {
        startNewDeck(true);
      } else if (state.currentCard) {
        discardCurrentCard();
      } else {
        drawCard();
      }
    });

    el.btnUndo.addEventListener('click', undoLastAction);

    el.btnShuffle.addEventListener('click', () => {
      const inProgress = state.discarded.length > 0 || state.currentCard !== null;
      if (!inProgress || confirm('Vuoi rimescolare tutto il mazzo e ricominciare?')) {
        startNewDeck(true);
      }
    });

    el.btnHistory.addEventListener('click', () => {
      renderHistoryModal();
      openModal('modalHistory');
    });

    el.btnCustom.addEventListener('click', () => {
      renderCustomModal();
      openModal('modalCustom');
    });

    el.btnRules.addEventListener('click', () => openModal('modalRules'));

    el.btnApplyCustom.addEventListener('click', () => {
      state.selectedDecks = [...tempDecks];
      state.selectedCategories = [...tempCats];
      closeModal('modalCustom');
      startNewDeck(true);
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
  }

  // INIT
  async function init() {
    try {
      const res = await fetch('decks.json');
      catalog = await res.json();
      el.imgBack.src = catalog.cardBack;

      const restored = loadState();
      if (!restored) {
        state.selectedDecks = catalog.decks.filter(d => d.enabledByDefault).map(d => d.id);
        state.selectedCategories = Object.keys(catalog.categories);
        startNewDeck(true);
      } else {
        render();
        if (!state.currentCard && state.remaining.length > 0) {
          triggerShuffleAnimation();
        }
      }

      bindEvents();

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js').catch(() => {});
      }
    } catch (err) {
      el.stageHint.textContent = 'Errore nel caricamento di decks.json. Avvia da un server locale o online.';
    }
  }

  init();
})();
