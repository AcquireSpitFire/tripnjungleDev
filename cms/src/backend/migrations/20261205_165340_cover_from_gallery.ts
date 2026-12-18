import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

// The cover of an exhibition becomes a ticked gallery item ("Cover") instead of a separate upload
// (src/backend/collections/Exhibitions.ts, src/domain/cover.ts):
//   1. the cover is in the gallery already → that row is ticked
//   2. it is not → it becomes the first gallery item, ticked
//   3. the old column front_page_id is emptied (it stays, so the table is not rebuilt)
const HAS_COVER = sql`e.front_page_id IS NOT NULL`
const IN_GALLERY = sql`EXISTS (SELECT 1 FROM exhibitions_gallery g WHERE g._parent_id = e.id AND g.file_id = e.front_page_id)`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`exhibitions_gallery\` ADD \`cover\` integer;`)

  // 1. Tick the first gallery row that shows the cover
  await db.run(sql`
    UPDATE exhibitions_gallery SET cover = 1
    WHERE id IN (
      SELECT (
        SELECT g.id FROM exhibitions_gallery g
        WHERE g._parent_id = e.id AND g.file_id = e.front_page_id
        ORDER BY g._order LIMIT 1
      )
      FROM exhibitions e WHERE ${HAS_COVER} AND ${IN_GALLERY}
    );`)

  // 2. Not in the gallery: make room at the start and insert it there (id like Payload's row ids)
  await db.run(sql`
    UPDATE exhibitions_gallery SET _order = _order + 1
    WHERE _parent_id IN (SELECT e.id FROM exhibitions e WHERE ${HAS_COVER} AND NOT ${IN_GALLERY});`)
  await db.run(sql`
    INSERT INTO exhibitions_gallery (_order, _parent_id, id, file_id, cover)
    SELECT
      COALESCE((SELECT MIN(g._order) FROM exhibitions_gallery g WHERE g._parent_id = e.id), 2) - 1,
      e.id,
      lower(hex(randomblob(12))),
      e.front_page_id,
      1
    FROM exhibitions e WHERE ${HAS_COVER} AND NOT ${IN_GALLERY};`)

  // 3. The old field is not used anymore
  await db.run(sql`UPDATE exhibitions SET front_page_id = NULL WHERE front_page_id IS NOT NULL;`)
}

// Back: the ticked item becomes the separate cover again (inserted rows stay in the gallery)
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`
    UPDATE exhibitions SET front_page_id = (
      SELECT g.file_id FROM exhibitions_gallery g
      WHERE g._parent_id = exhibitions.id AND g.cover = 1 LIMIT 1
    );`)
  await db.run(sql`ALTER TABLE \`exhibitions_gallery\` DROP COLUMN \`cover\`;`)
}
