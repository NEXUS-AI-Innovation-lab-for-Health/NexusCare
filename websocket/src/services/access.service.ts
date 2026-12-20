import pg from 'pg';
import type { AuthUser } from '../auth';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Qui peut entrer dans un salon (même règle dans rest-api/src/messages/messages.service.ts) :
 * - dm_<a>_<b>  : les deux interlocuteurs uniquement ;
 * - group_<id>  : les membres du groupe et les administrateurs plateforme ;
 * - réunion     : ses participants, son administrateur et les administrateurs plateforme.
 * Tout autre nom de salon est refusé, de même qu'en cas d'erreur de base de données.
 */
export async function canAccessRoom(room: unknown, user: AuthUser): Promise<boolean> {
    if (typeof room !== 'string') return false;
    try {
        if (room.startsWith('dm_')) {
            const ids = room.slice('dm_'.length).split('_');
            return ids.length === 2 && ids.includes(user.id);
        }
        if (room.startsWith('group_')) {
            const result = await pool.query(
                `SELECT 1 FROM groups g
                 LEFT JOIN group_members m ON m."groupId" = g.id AND m."userId" = $2
                 WHERE g.id = $1 AND ($3::boolean OR m.id IS NOT NULL)
                 LIMIT 1`,
                [room.slice('group_'.length), user.id, user.isAdmin],
            );
            return (result.rowCount ?? 0) > 0;
        }
        const result = await pool.query(
            `SELECT 1 FROM meetings r
             LEFT JOIN meeting_participants p ON p."meetingId" = r.id AND p."userId" = $2
             WHERE (r.id = $1 OR r."roomId" = $1)
               AND ($3::boolean OR r."roomAdminId" = $2 OR p.id IS NOT NULL)
             LIMIT 1`,
            [room, user.id, user.isAdmin],
        );
        return (result.rowCount ?? 0) > 0;
    } catch (err) {
        console.error('[ACCES] Vérification impossible, accès refusé :', err);
        return false;
    }
}
