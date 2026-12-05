/** Seuil de l'indicateur qualité de la HAS : au moins trois spécialités différentes. */
export const QUORUM_SPECIALTIES = 3;

/**
 * Feuille de présence et quorum (US-41, US-42) à partir des participations d'une réunion.
 * Est présente une personne dont l'arrivée dans la salle a été enregistrée.
 */
export function attendanceOf(participations: any[]) {
    const attendance = participations.map((p) => ({
        userId: p.userId,
        name: `${p.user.firstName} ${p.user.lastName}`,
        specialty: p.profession?.name ?? '',
        present: !!p.joinedAt,
        joinedAt: p.joinedAt,
        leftAt: p.leftAt,
    }));
    const distinct = (list: typeof attendance) => [...new Set(list.map((a) => a.specialty).filter(Boolean))].sort();
    const presentSpecialties = distinct(attendance.filter((a) => a.present));
    return {
        attendance,
        quorum: {
            required: QUORUM_SPECIALTIES,
            presentSpecialties,
            invitedSpecialties: distinct(attendance),
            reached: presentSpecialties.length >= QUORUM_SPECIALTIES,
        },
    };
}
