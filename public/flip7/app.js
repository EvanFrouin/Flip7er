const api = (path, opts = {}) => fetch(path, opts).then(r => r.json());
const $ = id => document.getElementById(id);

let pathParts = window.location.pathname.split('/').filter(Boolean);
pathParts = pathParts.slice(1);
if (pathParts[0] === 'play') {
  // Mode joueur : /play/partie/session/joueur
  const session = pathParts[2];
  const joueur = pathParts[3];
  const partie = pathParts[1]; // ou adapte selon besoin
  startGame(partie, session, joueur);
} else if (pathParts[0] === 'spec') {
  // Mode spectateur : /spec/partie/session
  const partie = pathParts[1];
  const session = pathParts[2];
  showSpectatorView(partie, session);
} else if (pathParts[0] === 'admin') {
  showAdminView();
} else {
  // Page d'accueil ou autre, afficher message simple
  document.body.innerHTML = `<h2>URL non reconnue.</h2>`;
}

async function startGame(partie, session, joueur) {
  // Initialiser état
  let state = {
    joueur,
    partie,
    session,
    currentScore: 0,
    virtualScore: 0,
    tour: 1,
    cartesPrises: [],
    virtualMax: 0
  };

  // Elements UI (à adapter à ta page partie.html)
  const mainCardsEl = $('mainCards');
  const bonusCardsEl = $('bonusCards');
  const currentScoreEl = $('currentScore');
  const virtualScoreEl = $('virtualScore');
  const tourNumberEl = $('tourNumber');
  const flip7El = $('flip7Bonus');
  const stopBtn = $('stopBtn');
  const lostBtn = $('lostBtn');
  const nextBtn = $('nextBtn');
  //const captionPlay = $('captionPlay');
  const captionPlay = document.getElementById('captionPlay');
  // Récupérer ou créer la partie
  const res = await api(`/flip7/api/partie/${partie}/${session}/${joueur}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}) // si l'API attend un body vide ou rien, sinon adapte
  });
  
  if (res.error) return alert(res.error);

  state.currentScore = res.data.current_score || 0;
  state.virtualScore = state.currentScore;
  state.tour = res.data.tour || 1;

  renderGame();

  // --- Fonctions internes ---

  function renderGame() {
    currentScoreEl.textContent = state.currentScore;
    virtualScoreEl.textContent = state.virtualScore;
    tourNumberEl.textContent = state.tour;
    flip7El.style.display = 'none';
    //captionPlay.textContent = `${partie} - ${session} - ${joueur}`;

    mainCardsEl.innerHTML = '';
    for (let i = 0; i <= 12; i++) {
      const btn = document.createElement('button');
      btn.className = 'card';
      btn.textContent = i;
      btn.dataset.label = i.toString();
      setupCardEvents(btn);
      mainCardsEl.appendChild(btn);
    }

    bonusCardsEl.innerHTML = '';
    const bonuses = ['+2', '+4', '+6', '+8', '+10', 'x2'];
    bonuses.forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'bonus card';
      btn.textContent = b;
      btn.dataset.label = b;
      setupCardEvents(btn);
      bonusCardsEl.appendChild(btn);
    });

    stopBtn.disabled = false;
    captionPlay.textContent = `${decodeURIComponent(partie)} - ${session} - ${decodeURIComponent(joueur)}`;
  }

  function setupCardEvents(el) {
    el.onclick = () => {
      const label = el.dataset.label;
      if (state.cartesPrises.includes(label)) {
        // Deselect
        state.cartesPrises = state.cartesPrises.filter(c => c !== label);
        el.classList.remove('selected');
      } else {
        // Select
        state.cartesPrises.push(label);
        el.classList.add('selected');
      }
      recalcVirtualScore();
    };
  }

  function recalcVirtualScore() {
    // Sépare cartes classiques et bonus
    const cartesClassiques = state.cartesPrises.filter(c => /^[0-9]+$/.test(c)).map(Number);
    const cartesBonus = state.cartesPrises.filter(c => !/^[0-9]+$/.test(c));

    // Somme cartes classiques
    let scoreClassique = cartesClassiques.reduce((a, b) => a + b, 0);
    // Somme cartes bonus sauf x2
    let bonusSum = cartesBonus
      .filter(b => b !== 'x2')
      .reduce((a, b) => a + Number(b.slice(1)), 0);

    // Appliquer x2 seulement sur cartes classiques
    const hasX2 = cartesBonus.includes('x2');
    if (hasX2) scoreClassique *= 2;

    let totalVirtuel = state.currentScore + scoreClassique + bonusSum;
    state.virtualScore = totalVirtuel;
    virtualScoreEl.textContent = totalVirtuel;

    // Gestion Flip 7 (7 cartes classiques différentes)
    const uniqueClassiques = new Set(cartesClassiques);
    if (uniqueClassiques.size >= 7) {
      state.virtualScore += 15;
      virtualScoreEl.textContent = state.virtualScore;
      flip7El.style.display = 'block';
      lostBtn.disabled = true; // bloquer bouton perdu
    } else {
      flip7El.style.display = 'none';
      lostBtn.disabled = false;
    }
  }

  stopBtn.onclick = async () => {
    // Finir tour avec score virtuel
    if (!confirm(`Ajouter les points ?`)) return;
    await finishTurn(true);
  };
  lostBtn.onclick = async () => {
    // Finir tour sans ajouter score virtuel
    if (!confirm(`Dommage...`)) return;
    await finishTurn(false);
  };
  nextBtn.onclick = async () => {
    // Finir tour sans ajouter score virtuel
    if (!confirm(`Partie suivante ?`)) return;
    const url = `/flip7/play/${decodeURIComponent(partie)}/${parseInt(session)+1}/${decodeURIComponent(joueur)}`;
    window.location.href = url;
  };

  async function finishTurn(applyVirtual) {
    const body = {
      partie: state.partie,
      session: state.session,
      joueur: state.joueur,
      tour_number: state.tour,
      score_debut: state.currentScore,
      score_virtuel_max: state.virtualScore,
      score_fin: applyVirtual ? state.virtualScore : state.currentScore,
      cartes_utilisees: state.cartesPrises
    };

    const res = await api(`/flip7/api/tour/${partie}/${session}/${joueur}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.error) return alert(res.error);

    state.tour++;
    state.currentScore = body.score_fin;
    state.virtualScore = state.currentScore;
    state.cartesPrises = [];
    flip7El.style.display = 'none';
    stopBtn.disabled = false;

    // Reset UI cartes sélectionnées
    document.querySelectorAll('.card.selected').forEach(el => el.classList.remove('selected'));

    currentScoreEl.textContent = state.currentScore;
    virtualScoreEl.textContent = state.virtualScore;
    tourNumberEl.textContent = state.tour;
  }
}

async function showSpectatorView(partie, session) {

  const tbody = document.getElementById('scoreTableBody');
  const lastUpdated = document.getElementById('lastUpdated');
  const captionSpec = document.getElementById('captionSpec');
  const config = {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      plugins: {
      },
      interaction: {
        intersect: false,
      },
      scales: {
        x: {
          display: true,

        },
        y: {
          display: true,
          suggestedMin: 0,
          suggestedMax: 250
        }
      },
      plugins: {
        legend: { position: 'bottom' },
        annotation: {
          annotations: {
            line1: {
              type: 'line',
              yMin: 200,
              yMax: 200,
              borderColor: 'red',
              borderWidth: 2,
              borderDash: [6, 6], // pointillé
              label: {
                content: 'Seuil 200',
                enabled: true,
                position: 'end',
                backgroundColor: 'rgba(255,0,0,0.7)',
                color: 'white',
                font: { weight: 'bold' }
              }
            }
          }
        }
      }
    },
  };
  myChart = new Chart(document.getElementById('scoreChart').getContext('2d'), config);
  async function loadScores(myChart) {
    try {
        const res = await api(`/flip7/api/scores/${partie}/${session}`);
        if (!res.scores || res.scores.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Aucun joueur trouvé</td></tr>`;
        return;
        }
            tbody.innerHTML = '';
            captionSpec.innerHTML = `${decodeURIComponent(partie)} - ${decodeURIComponent(session)}`
            res.scores.sort((a, b) => b.current_score - a.current_score);
            res.scores.forEach(s => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${s.joueur}</td>
                <td>${s.current_score}</td>
                <td>${s.tour_number || s.tours.length || '-'}</td>
            `;
            tbody.appendChild(tr);
           });
            loadGraph(res.scores,myChart)
            lastUpdated.textContent = `Dernière mise à jour : ${new Date().toLocaleTimeString()}`;
        } catch (e) {
            alert(e)
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:red;">Erreur lors du chargement</td></tr>`;
            lastUpdated.textContent = `Dernière mise à jour : --`;
        }
    }
    const nextSpecBtn = document.getElementById('nextSpecBtn');

    nextSpecBtn.onclick = async () => {
        // Finir tour sans ajouter score virtuel
        if (!confirm(`Partie suivante ?`)) return;
        const url = `/flip7/spec/${decodeURIComponent(partie)}/${parseInt(session)+1}`;
        window.location.href = url;
    };

    loadScores(myChart); 
    setInterval(() => loadScores(myChart), 3000); 
}

async function loadGraph(scores,myChart){
  let labels = []
  const datasets = []
  scores.forEach(s => {
    let label = [];
    const datapoints = [];
    const v_datapoints = [];
    datapoints.push(0)
    v_datapoints.push(0)
    s.tours.forEach(y => {
      datapoints.push(y.score_fin)
      v_datapoints.push(y.score_virtuel_max)
    });
    label = Array.from({ length: s.tours.length+1 }, (_, i) => `${i}`);
    if ( label.length > labels.length){
      labels = label
    }
    datasets.push({
      label: s.joueur,
      data: datapoints,
      borderColor: s.color,
      fill: false,
      tension: 0.1
    });
    const checkbox = document.getElementById('virtuel');
    if (checkbox.checked){
      datasets.push({
        label: `${s.joueur} V`,
        data: v_datapoints,
        borderColor: s.color,
        fill: false,
        tension: 0.1,
        borderDash: [5, 5]  // 5px trait, 5px espace
      });
    }
   });
   const data = {
    labels,
    datasets
  };
  myChart.data = data
  myChart.update('none');
}

async function showAdminView() {

    const tbody = document.getElementById('scoreTableBody');
    const lastUpdated = document.getElementById('lastUpdated');
    const captionSpec = document.getElementById('captionSpec');
  
    async function loadParties() {
      try {
          const res = await api(`/flip7/api/scores/${partie}/${session}`);
          if (!res.scores || res.scores.length === 0) {
              tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Aucun joueur trouvé</td></tr>`;
          return;
          }
              tbody.innerHTML = '';
              captionSpec.innerHTML = `${decodeURIComponent(partie)} - ${decodeURIComponent(session)}`
              res.scores.forEach(s => {
              const tr = document.createElement('tr');
              tr.innerHTML = `
                  <td>${s.joueur}</td>
                  <td>${s.current_score}</td>
                  <td>${s.tour_number || s.tours.length || '-'}</td>
              `;
              tbody.appendChild(tr);
             });
              lastUpdated.textContent = `Dernière mise à jour : ${new Date().toLocaleTimeString()}`;
          } catch (e) {
              tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:red;">Erreur lors du chargement</td></tr>`;
              lastUpdated.textContent = `Dernière mise à jour : --`;
          }
      }

    loadParties();
    setInterval(loadParties, 3000); // rafraichit toutes les 3 secondes
  }
  
  async function deletePartie(partie, session) {
    if (!confirm(`Supprimer ${partie} / ${session} ?`)) return;
    await fetch(`/flip7/api/admin/parties/${partie}`, { method: 'DELETE' });
    showAdminView();
  }
  