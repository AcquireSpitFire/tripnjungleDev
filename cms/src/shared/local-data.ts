// Where the data lives when .env sets nothing: everything local in cms/data/ (ignored by git,
// see data/README.md). When hosting, DATABASE_URI and MEDIA_DIR point at the persistent volume.

export const DEFAULT_DATABASE_URI = 'file:./data/tripnjungle.db'
export const DEFAULT_MEDIA_DIR = 'data/media'
// Copies the maintenance scripts make before they change a database (next to it, in backups/)
export const BACKUP_FOLDER = 'backups'

export const databaseUri = (): string => process.env.DATABASE_URI || DEFAULT_DATABASE_URI
export const mediaDir = (): string => process.env.MEDIA_DIR || DEFAULT_MEDIA_DIR
