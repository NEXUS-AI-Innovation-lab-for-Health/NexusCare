import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/decorators';
import { CreateMessageDto } from './dto/create-message.dto';
import { serializeMessage } from '../common/serializers/serializers';

@Injectable()
export class MessagesService {
    constructor(private prisma: PrismaService) {}

    /**
     * Qui peut lire et écrire dans un salon (même règle dans websocket/src/services/access.service.ts) :
     * - dm_<a>_<b>  : les deux interlocuteurs uniquement ;
     * - group_<id>  : les membres du groupe et les administrateurs plateforme ;
     * - réunion     : ses participants, son administrateur et les administrateurs plateforme.
     * Tout autre nom de salon est refusé.
     */
    async assertCanAccessRoom(room: unknown, me: AuthUser) {
        if (typeof room !== 'string' || !(await this.canAccessRoom(room, me))) {
            throw new ForbiddenException("Vous n'avez pas accès à ce salon");
        }
    }

    private async canAccessRoom(room: string, me: AuthUser): Promise<boolean> {
        if (room.startsWith('dm_')) {
            const ids = room.slice('dm_'.length).split('_');
            return ids.length === 2 && ids.includes(me.id);
        }
        if (room.startsWith('group_')) {
            const group = await this.prisma.group.findUnique({
                where: { id: room.slice('group_'.length) },
                include: { members: { select: { userId: true } } },
            });
            return !!group && (me.isAdmin || group.members.some((m) => m.userId === me.id));
        }
        // La visioconférence nomme son salon avec l'identifiant de la réunion ; roomId est accepté aussi.
        const meeting = await this.prisma.meeting.findFirst({
            where: { OR: [{ id: room }, { roomId: room }] },
            include: { participants: { select: { userId: true } } },
        });
        return !!meeting && (me.isAdmin || meeting.roomAdminId === me.id || meeting.participants.some((p) => p.userId === me.id));
    }

    async create(createMessageDto: CreateMessageDto) {
        const message = await this.prisma.message.create({
            data: {
                content: createMessageDto.content,
                senderId: createMessageDto.sender,
                room: createMessageDto.room,
            },
        });
        return serializeMessage(message);
    }

    findAll() {
        // à faire si on veut un panel admin
        return;
    }

    async findByRoom(roomId: string) {
        const messages = await this.prisma.message.findMany({
            where: { room: roomId },
            orderBy: { createdAt: 'asc' },
        });
        return messages.map(serializeMessage);
    }

    remove(id: string) {
        // à faire si on veut un panel admin
        return;
    }
}
