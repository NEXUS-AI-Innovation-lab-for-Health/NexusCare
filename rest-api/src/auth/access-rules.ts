import type { AuthUser } from './decorators';

/**
 * Règles d'accès aux réunions et aux dossiers, regroupées ici pour n'avoir qu'un endroit à relire.
 * Elles travaillent sur la forme « sérialisée » d'une réunion (celle que renvoie l'API).
 */

const idOf = (value: any): string | undefined => (typeof value === 'string' ? value : value?.id);

export function isRoomAdmin(meeting: any, me: AuthUser): boolean {
    return idOf(meeting?.roomAdmin) === me.id;
}

/** Membre d'une réunion : participant, administrateur de la réunion ou administrateur de la plateforme. */
export function isMeetingMember(meeting: any, me: AuthUser): boolean {
    return me.isAdmin || isRoomAdmin(meeting, me) || (meeting?.participants ?? []).some((p: any) => idOf(p.user) === me.id);
}

/**
 * Retire d'une réunion le contenu des dossiers que l'utilisateur n'a pas le droit de lire (US-17) :
 * le dossier d'un participant masqué reste réservé à lui-même et aux administrateurs.
 */
export function redactMeeting<T extends { participants?: any[] } | null>(meeting: T, me: AuthUser): T {
    if (!meeting) return meeting;
    const privileged = me.isAdmin || isRoomAdmin(meeting, me);
    const member = isMeetingMember(meeting, me);
    return {
        ...meeting,
        participants: (meeting.participants ?? []).map((p: any) =>
            privileged || idOf(p.user) === me.id || (member && p.isVisible)
                ? p
                : { ...p, patientRecord: undefined },
        ),
    };
}
