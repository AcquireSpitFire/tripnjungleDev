# Local data

Everything the app stores locally lives in this folder. Git ignores all of it except this file:
none of it may be committed.

| Path | What |
| --- | --- |
| `tripnjungle.db` | the SQLite database of local development (`DATABASE_URI`, default `file:./data/tripnjungle.db`) |
| `media/` | uploaded images, videos and their sizes; `media/watermarked/` holds watermarked copies made on demand and can be deleted at any time (`MEDIA_DIR`, default `data/media`) |
| `backups/` | copies of databases: made by `npm run db:repair-dev` before it changes anything, and the place for backups downloaded from the server (e.g. `backups/2026-12-20-railway/tripnjungle.db` + `media/`) |

When hosting, the data is not here: `DATABASE_URI` and `MEDIA_DIR` point at the persistent volume
(see `docs/OPERATIONS.md` → Hosting).

To work with a downloaded backup, copy it to `tripnjungle.db` and `media/` here (stop `npm run dev`
first), or point `DATABASE_URI` and `MEDIA_DIR` in `.env` at the backup folder.
