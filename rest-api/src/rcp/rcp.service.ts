import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MeetingsService } from '../meetings/meetings.service';
import { isMeetingMember, isRoomAdmin } from '../auth/access-rules';
import type { AuthUser } from '../auth/decorators';
import { attendanceOf } from './quorum';
import { CreateCaseDto, UpdateCaseDto } from './rcp.dto';

/** Champs qui composent l'avis : les modifier après validation impose de valider à nouveau. */
const DECISION_FIELDS = ['patientFirstName', 'patientLastName', 'question', 'proposal', 'responsible', 'dueDate'] as const;

@Injectable()
export class RcpService {
    constructor(private prisma: PrismaService, private meetings: MeetingsService) {}

    /** Tout accès passe par ici : membre de la réunion, et organisateur pour les actions réservées. */
    async access(meetingId: string, me: AuthUser, organizerOnly = false) {
        const meeting: any = await this.meetings.findOne(meetingId);
        if (!isMeetingMember(meeting, me)) throw new ForbiddenException('Vous ne participez pas à cette réunion');
        const canManage = me.isAdmin || isRoomAdmin(meeting, me);
        if (organizerOnly && !canManage) throw new ForbiddenException("Action réservée à l'organisateur de la réunion");
        return { meeting, canManage };
    }

    private async userName(id: string) {
        const user = await this.prisma.user.findUnique({ where: { id } });
        return user ? `${user.firstName} ${user.lastName}` : 'Inconnu';
    }

    private async attendance(meetingId: string) {
        const participations = await this.prisma.meetingParticipant.findMany({
            where: { meetingId },
            include: { user: true, profession: true },
        });
        return attendanceOf(participations);
    }

    /** US-39 : le patient saisi à la création de la réunion devient le premier dossier de l'ordre du jour. */
    private async listCases(meeting: any) {
        const where = { meetingId: meeting.id };
        if (!(await this.prisma.meetingCase.count({ where }))) {
            const id = `${meeting.id}-initial`;
            await this.prisma.meetingCase.upsert({
                where: { id },
                update: {},
                create: { id, meetingId: meeting.id, patientFirstName: meeting.patientFirstName ?? '', patientLastName: meeting.patientLastName ?? '' },
            });
        }
        return this.prisma.meetingCase.findMany({ where, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] });
    }

    async overview(meetingId: string, me: AuthUser) {
        const { meeting, canManage } = await this.access(meetingId, me);
        const [cases, report, attendance] = await Promise.all([
            this.listCases(meeting),
            this.prisma.meetingReport.findUnique({ where: { meetingId } }),
            this.attendance(meetingId),
        ]);
        return {
            meeting: { id: meeting.id, subject: meeting.subject, scheduledDate: meeting.scheduledDate, time: meeting.time },
            canManage,
            cases,
            report,
            ...attendance,
        };
    }

    async addCase(meetingId: string, dto: CreateCaseDto, me: AuthUser) {
        const { meeting } = await this.access(meetingId, me, true);
        if (!dto.patientFirstName.trim() || !dto.patientLastName.trim()) throw new BadRequestException('Nom et prénom du patient obligatoires');
        const cases = await this.listCases(meeting);
        return this.prisma.meetingCase.create({
            data: {
                meetingId,
                position: Math.max(...cases.map((c) => c.position)) + 1,
                patientFirstName: dto.patientFirstName.trim(),
                patientLastName: dto.patientLastName.trim(),
                question: dto.question?.trim() ?? '',
            },
        });
    }

    private async findCase(meetingId: string, caseId: string) {
        const found = await this.prisma.meetingCase.findFirst({ where: { id: caseId, meetingId } });
        if (!found) throw new NotFoundException('Dossier introuvable dans cette réunion');
        return found;
    }

    async updateCase(meetingId: string, caseId: string, dto: UpdateCaseDto, me: AuthUser) {
        await this.access(meetingId, me, true);
        const current: any = await this.findCase(meetingId, caseId);
        const data: any = { ...dto };
        if (dto.dueDate !== undefined) {
            const date = dto.dueDate ? new Date(`${dto.dueDate}T00:00:00Z`) : null;
            if (date && Number.isNaN(date.getTime())) throw new BadRequestException('Échéance invalide');
            data.dueDate = date;
        }
        const changed = DECISION_FIELDS.some((field) => data[field] !== undefined
            && String(data[field]?.toISOString?.() ?? data[field] ?? '') !== String(current[field]?.toISOString?.() ?? current[field] ?? ''));

        // US-30 : l'avis validé est archivé avant d'être remplacé.
        if (changed && current.validatedAt) {
            const archived = {
                validatedAt: current.validatedAt, validatedByName: current.validatedByName,
                quorumJustification: current.quorumJustification,
                ...Object.fromEntries(DECISION_FIELDS.map((field) => [field, current[field]])),
            };
            data.versions = [...(current.versions as any[]), JSON.parse(JSON.stringify(archived))];
            data.validatedAt = null;
            data.validatedById = null;
            data.validatedByName = null;
            data.quorumJustification = null;
        }
        return this.prisma.meetingCase.update({ where: { id: caseId }, data });
    }

    async removeCase(meetingId: string, caseId: string, me: AuthUser) {
        await this.access(meetingId, me, true);
        const current: any = await this.findCase(meetingId, caseId);
        if (current.validatedAt || (current.versions as any[]).length) {
            throw new BadRequestException('Un dossier qui a reçu un avis validé ne peut pas être retiré');
        }
        if ((await this.prisma.meetingCase.count({ where: { meetingId } })) <= 1) {
            throw new BadRequestException("L'ordre du jour doit garder au moins un dossier");
        }
        await this.prisma.meetingCase.delete({ where: { id: caseId } });
        return { id: caseId, deleted: true };
    }

    async orderCases(meetingId: string, ids: string[], me: AuthUser) {
        const { meeting } = await this.access(meetingId, me, true);
        const cases = await this.listCases(meeting);
        if (ids.length !== cases.length || !cases.every((c) => ids.includes(c.id))) {
            throw new BadRequestException("La liste doit contenir chaque dossier de l'ordre du jour une fois");
        }
        await this.prisma.$transaction(ids.map((id, position) => this.prisma.meetingCase.update({ where: { id }, data: { position } })));
        return this.listCases(meeting);
    }

    /** US-30 et US-41 : un avis complet, validé avec le quorum ou avec une justification écrite. */
    async validateCase(meetingId: string, caseId: string, justification: string | undefined, me: AuthUser) {
        await this.access(meetingId, me, true);
        const current = await this.findCase(meetingId, caseId);
        if (current.validatedAt) throw new BadRequestException('Cet avis est déjà validé');
        if (!current.proposal.trim() || !current.responsible.trim() || !current.dueDate) {
            throw new BadRequestException('Renseignez la proposition, le responsable et l’échéance avant de valider');
        }
        const { quorum } = await this.attendance(meetingId);
        if (!quorum.reached && !justification?.trim()) {
            throw new BadRequestException(`Quorum non atteint (${quorum.presentSpecialties.length} spécialité(s) présente(s) sur ${quorum.required}) : une justification est obligatoire`);
        }
        return this.prisma.meetingCase.update({
            where: { id: caseId },
            data: {
                validatedAt: new Date(),
                validatedById: me.id,
                validatedByName: await this.userName(me.id),
                quorumJustification: quorum.reached ? null : justification!.trim(),
                status: 'examine',
            },
        });
    }

    /** US-45 : on trace à qui l'avis validé a été remis ; l'envoi se fait hors de l'application. */
    async addTransmission(meetingId: string, caseId: string, recipient: string, me: AuthUser) {
        await this.access(meetingId, me);
        const current: any = await this.findCase(meetingId, caseId);
        if (!current.validatedAt) throw new BadRequestException('Seul un avis validé peut être transmis');
        if (!recipient.trim()) throw new BadRequestException('Indiquez le destinataire');
        const entry = { recipient: recipient.trim(), date: new Date().toISOString(), byName: await this.userName(me.id), validatedAt: current.validatedAt.toISOString() };
        return this.prisma.meetingCase.update({ where: { id: caseId }, data: { transmissions: [...(current.transmissions as any[]), entry] } });
    }

    /** US-29 */
    async saveReport(meetingId: string, content: string, me: AuthUser) {
        await this.access(meetingId, me, true);
        if (!content.trim()) throw new BadRequestException('Le compte rendu est vide');
        const author = { authorId: me.id, authorName: await this.userName(me.id) };
        return this.prisma.meetingReport.upsert({
            where: { meetingId },
            update: { content, ...author },
            create: { meetingId, content, ...author },
        });
    }
}
