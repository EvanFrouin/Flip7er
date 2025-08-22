const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');

async function ensureDir(dir) {
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (e) {}
}

// Création ou récupération partie/joueur/session
app.post('/flip7/api/partie/:partie/:session/:joueur', async (req, res) => {
  const { partie, session, joueur } = req.params;
  const dirPartie = path.join(DATA_DIR, partie, session);
  const fileJoueur = path.join(dirPartie, `${joueur}.json`);

  await ensureDir(dirPartie);

  try {
    const content = await fs.readFile(fileJoueur, 'utf8');
    const data = JSON.parse(content);
    res.json({ data });
  } catch {
    const initData = {
      current_score: 0,
      tours: [],
      tour_courant: 1,
      color: getRandomColor()
    };
    await fs.writeFile(fileJoueur, JSON.stringify(initData, null, 2));
    res.json({ data: initData });
  }
});

// Enregistrement d’un tour
app.post('/flip7/api/tour/:partie/:session/:joueur', async (req, res) => {
  const { partie, session, joueur } = req.params;
  const { tour_number, score_debut, score_virtuel_max, score_fin, cartes_utilisees } = req.body;

  const fileJoueur = path.join(DATA_DIR, partie, session, `${joueur}.json`);
  try {
    const content = await fs.readFile(fileJoueur, 'utf8');
    const data = JSON.parse(content);

    data.tours.push({
      tour_number,
      score_debut,
      score_virtuel_max,
      score_fin,
      cartes_utilisees
    });
    data.current_score = score_fin;
    data.tour_courant = tour_number + 1;

    await fs.writeFile(fileJoueur, JSON.stringify(data, null, 2));
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du tour' });
  }
});

// Récupération scores pour spectateur
app.get('/flip7/api/scores/:partie/:session', async (req, res) => {
  const { partie, session } = req.params;
  const dirPartie = path.join(DATA_DIR, partie, session);
  try {
    const files = await fs.readdir(dirPartie);
    const scores = [];
    for (const file of files) {
      if (file.endsWith('.json')) {
        const content = await fs.readFile(path.join(dirPartie, file), 'utf8');
        const data = JSON.parse(content);
        const joueur = file.replace('.json', '');
        scores.push({
          joueur,
          current_score: data.current_score,
          tours: data.tours,
          color: data.color
        });
      }
    }
    res.json({ scores });
  } catch {
    res.json({ scores: [] });
  }
});

app.get('/flip7/api/admin/parties', async (req, res) => {
    try {
      const parties = [];
      const partiesDirs = await fs.readdir(DATA_DIR);
  
      for (const partie of partiesDirs) {
        const sessionsDirs = await fs.readdir(path.join(DATA_DIR, partie));
  
        let joueurs = [];
        for (const session of sessionsDirs) {
          const joueursFiles = await fs.readdir(path.join(DATA_DIR, partie, session));
          const nomsJoueurs = joueursFiles
            .filter(f => f.endsWith('.json'))
            .map(f => f.replace('.json', ''));
          joueurs.push(...nomsJoueurs);
        }
  
        parties.push({
          partie,
          session: sessionsDirs.length, // nombre total de sessions
          joueurs // liste complète des joueurs
        });
      }
  
      res.json({ parties });
    } catch (e) {
      res.json({ parties: [] });
    }
  });
  
  
// Supprimer une partie
app.delete('/flip7/api/admin/parties/:partie', async (req, res) => {
const { partie } = req.params;
const dir = path.join(DATA_DIR, partie);
try {
    await fs.rm(dir, { recursive: true, force: true });
    res.json({ success: true });
} catch (e) {
    res.status(500).json({ error: 'Impossible de supprimer' });
}
});

  

// Pages HTML
app.get('/flip7', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});

// Partie jeu avec /play/ devant
app.get('/flip7/play/:partie/:session/:joueur', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/partie.html'));
});

// Spectateur
app.get('/flip7/spec/:partie/:session', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/spectator.html'));
});


// Spectateur
app.get('/flip7/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/admin.html'));
  });
const PORT = process.env.PORT || 80;
app.listen(PORT, () => console.log(`Serveur lancé sur http://localhost:${PORT}`));

function getRandomColor() {
  const letters = '0123456789ABCDEF';
  let color = '#';
  for (let i = 0; i < 6; i++) color += letters[Math.floor(Math.random() * 16)];
  return color;
}