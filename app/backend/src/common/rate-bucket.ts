import type { Database } from "../database/database.module.js";

// InvitationRateBucket conserva el nombre histórico. Cada operación aporta
// su clave ya resumida y su propia ventana. El incremento es atómico en PostgreSQL.
export async function incrementBucket(
  db: Database,
  key: string,
  expiresAt: Date,
) {
  const row = await db.invitationRateBucket.upsert({
    where: { key },
    create: { key, count: 1, expiresAt },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  return row.count;
}
