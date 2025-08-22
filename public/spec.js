export function showSpectatorView(api, partie, session) {

      const tbody = document.getElementById('scoreTableBody');
      const lastUpdated = document.getElementById('lastUpdated');
      const captionSpec = document.getElementById('captionSpec');
    
      async function loadScores() {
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
                    <td>${s.tour_number || s.tours || '-'}</td>
                `;
                tbody.appendChild(tr);
               });
                lastUpdated.textContent = `Dernière mise à jour : ${new Date().toLocaleTimeString()}`;
            } catch (e) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:red;">Erreur lors du chargement</td></tr>`;
                lastUpdated.textContent = `Dernière mise à jour : --`;
            }
        }
    
      loadScores();
      setInterval(loadScores, 3000); // rafraichit toutes les 3 secondes
    }
    