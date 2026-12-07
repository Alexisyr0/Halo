# Halo

Client perso pour l'écosystème d'addons Stremio : interface façon plateforme premium, suivi strict de ce que tu regardes (terminé, abandonné, note, accroche) et recos IA par Claude.

- Connexion avec ton compte Stremio : tes addons installés sont récupérés automatiquement.
- Fiches en français, tendances, top 10, rangées par genre via TMDB.
- Lecteur intégré (MP4/HLS), reprise automatique, épisode suivant, sous-titres, ouverture dans IINA / VLC / Infuse si le format ne passe pas dans le navigateur.
- Notation à chaque fin de film ou de série, question « accroché ou pas » si tu quittes en cours.
- Recos IA : un résumé compact de ton suivi est envoyé à Claude, bouton « Actualiser » sur l'accueil.
- Synchro Mac ↔ iPhone via Cloudflare KV.

## Déploiement Cloudflare Pages

1. Workers & Pages → Create → Pages → Connect to Git → ce dépôt.
2. Build : framework **Vite** (ou aucun), commande `npm run build`, dossier de sortie `dist`.
3. Settings → Variables and Secrets (Production) :

| Variable | Rôle | Obligatoire |
| --- | --- | --- |
| `TMDB_KEY` | Clé API TMDB (v3) ou jeton de lecture (v4) | Fortement conseillé |
| `ANTHROPIC_API_KEY` | Clé API Claude (console.anthropic.com) pour les recos IA | Pour les recos |
| `ALLOWED_EMAILS` | E-mail(s) Stremio autorisé(s) à utiliser les recos et la synchro, séparés par des virgules | Conseillé |
| `CLAUDE_MODEL` | Modèle Claude à utiliser (défaut : `claude-haiku-5-5`) | Non |

4. Settings → Bindings → KV namespace : crée un namespace `halo` et lie-le sous le nom **`HALO_KV`** (synchro entre appareils).
5. Redéploie (Deployments → Retry deployment) pour prendre en compte les variables.

## Développement local

```bash
npm install
npx wrangler pages dev -- npm run dev   # avec les Functions
```
Les secrets locaux vont dans `.dev.vars` (ignoré par git).

## Limites connues

- Le navigateur lit le MP4 (H.264/AAC) et le HLS. MKV, HEVC ou les sons DTS/AC3 passent souvent mal : Halo le signale et propose IINA, VLC ou Infuse.
- Les sources de type torrent ne sont pas prises en charge.
