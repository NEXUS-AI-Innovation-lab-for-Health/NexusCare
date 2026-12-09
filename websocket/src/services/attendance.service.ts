import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

/** Les salons de messagerie ont un préfixe ; les autres sont des salons de visioconférence. */
export const isMeetingRoom = (room: string) => !room.startsWith('group_') && !room.startsWith('dm_');

async function mark(change: string, room: string, userId: string) {
    try {
        await pool.query(
            `UPDATE meeting_participants p SET ${change}
             FROM meetings r
             WHERE p."meetingId" = r.id AND (r.id = $1 OR r."roomId" = $1) AND p."userId" = $2`,
            [room, userId],
        );
    } catch (err) {
        console.error('[PRESENCE] Enregistrement impossible :', err);
    }
}

/** US-42 : on garde la première arrivée ; revenir dans la salle efface l'heure de départ. */
export const markArrival = (room: string, userId: string) =>
    mark(`"joinedAt" = COALESCE(p."joinedAt", now() AT TIME ZONE 'utc'), "leftAt" = NULL`, room, userId);

export const markDeparture = (room: string, userId: string) =>
    mark(`"leftAt" = now() AT TIME ZONE 'utc'`, room, userId);
