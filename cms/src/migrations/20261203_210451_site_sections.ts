import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`site_sections\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`section\` text NOT NULL,
  	\`shown\` integer DEFAULT true,
  	\`teaser_text\` text,
  	\`teaser_image_id\` integer,
  	FOREIGN KEY (\`teaser_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`site\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`site_sections_order_idx\` ON \`site_sections\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`site_sections_parent_id_idx\` ON \`site_sections\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`site_sections_teaser_image_idx\` ON \`site_sections\` (\`teaser_image_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`site_sections\`;`)
}
