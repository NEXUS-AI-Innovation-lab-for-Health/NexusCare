import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/decorators';
import { RcpService } from './rcp.service';

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** Dossier jamais exposé en statique. */
const DIRECTORY = '/app/uploads/prive';
const TYPES: Record<string, string> = {
    '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.gif': 'image/gif', '.webp': 'image/webp', '.dcm': 'application/dicom',
};

/** US-35 : pièces jointes d'une réunion, réservées à ses membres. */
@Injectable()
export class AttachmentsService {
    constructor(private prisma: PrismaService, private rcp: RcpService) {}

    private shape({ storedName: _hidden, ...attachment }: any) {
        return attachment;
    }

    async list(meetingId: string, me: AuthUser) {
        await this.rcp.access(meetingId, me);
        const found = await this.prisma.attachment.findMany({ where: { meetingId }, orderBy: { createdAt: 'asc' } });
        return found.map((a) => this.shape(a));
    }

    async add(meetingId: string, file: Express.Multer.File | undefined, me: AuthUser) {
        await this.rcp.access(meetingId, me);
        if (!file) throw new BadRequestException('Aucun fichier reçu');
        // Multer lit le nom en latin1 : on rétablit les accents.
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const extension = path.extname(originalName).toLowerCase();
        if (!TYPES[extension]) throw new BadRequestException('Formats acceptés : PDF, images et DICOM');
        const storedName = `${randomUUID()}${extension}`;
        fs.mkdirSync(DIRECTORY, { recursive: true });
        fs.writeFileSync(path.join(DIRECTORY, storedName), file.buffer);
        const user = await this.prisma.user.findUnique({ where: { id: me.id } });
        return this.shape(await this.prisma.attachment.create({
            data: {
                meetingId, storedName, originalName, mimeType: TYPES[extension], size: file.size,
                uploaderId: me.id, uploaderName: user ? `${user.firstName} ${user.lastName}` : 'Inconnu',
            },
        }));
    }

    private async find(meetingId: string, id: string) {
        const found = await this.prisma.attachment.findFirst({ where: { id, meetingId } });
        if (!found) throw new NotFoundException('Pièce jointe introuvable');
        return found;
    }

    async open(meetingId: string, id: string, me: AuthUser) {
        await this.rcp.access(meetingId, me);
        const found = await this.find(meetingId, id);
        const location = path.join(DIRECTORY, found.storedName);
        if (!fs.existsSync(location)) throw new NotFoundException('Fichier absent du serveur');
        return { ...found, location };
    }

    async remove(meetingId: string, id: string, me: AuthUser) {
        const { canManage } = await this.rcp.access(meetingId, me);
        const found = await this.find(meetingId, id);
        if (found.uploaderId !== me.id && !canManage) {
            throw new ForbiddenException("Seul son auteur ou l'organisateur peut supprimer cette pièce jointe");
        }
        await this.prisma.attachment.delete({ where: { id } });
        fs.rmSync(path.join(DIRECTORY, found.storedName), { force: true });
        return { id, deleted: true };
    }
}
