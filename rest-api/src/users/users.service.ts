import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { serializeUser } from '../common/serializers/serializers';

/** Domaine réservé des comptes supprimés dont l'historique doit être conservé. */
const DELETED_DOMAIN = '@compte-supprime.invalid';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) {}

    async create(createUserDto: CreateUserDto) {
        const passwordHash = await argon2.hash(createUserDto.password);
        const user = await this.prisma.user.create({
            data: {
                email: createUserDto.email,
                firstName: createUserDto.firstName,
                lastName: createUserDto.lastName,
                professionId: createUserDto.profession,
                isAdmin: createUserDto.isAdmin ?? false,
                password: passwordHash,
            },
            include: { profession: true },
        });
        return serializeUser(user);
    }

    async findAll() {
        const users = await this.prisma.user.findMany({
            where: { NOT: { email: { endsWith: DELETED_DOMAIN } } },
            include: { profession: true },
        });
        return users.map(serializeUser);
    }

    async findOne(id: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            include: { profession: true },
        });
        return serializeUser(user);
    }

    async findByEmail(email: string) {
        const user = await this.prisma.user.findUnique({
            where: { email },
            include: { profession: true },
        });
        return serializeUser(user);
    }

    /** Usage interne (authentification uniquement) : retourne l'enregistrement brut AVEC le hash. */
    async findByEmailWithPassword(email: string) {
        return this.prisma.user.findUnique({
            where: { email },
            include: { profession: true },
        });
    }

    async checkPassword(id: string, password: string) {
        const user = await this.prisma.user.findUnique({ where: { id } });
        return !!user && argon2.verify(user.password, password);
    }

    async update(id: string, updateUserDto: UpdateUserDto) {
        const user = await this.prisma.user.update({
            where: { id },
            data: {
                ...(updateUserDto.email && { email: updateUserDto.email }),
                ...(updateUserDto.firstName && { firstName: updateUserDto.firstName }),
                ...(updateUserDto.lastName && { lastName: updateUserDto.lastName }),
                ...(updateUserDto.profession && { professionId: updateUserDto.profession }),
                ...(updateUserDto.isAdmin !== undefined && { isAdmin: updateUserDto.isAdmin }),
                ...(updateUserDto.password && { password: await argon2.hash(updateUserDto.password) }),
            },
            include: { profession: true },
        }).catch((error) => {
            if (error?.code === 'P2002') throw new BadRequestException('Cette adresse e-mail est déjà utilisée');
            throw error;
        });
        return serializeUser(user);
    }

    /**
     * Un compte sans activité est effacé. S'il a des réunions, des messages ou des groupes, la ligne est
     * conservée mais anonymisée et rendue inutilisable : l'historique médical reste lisible et cohérent.
     */
    async remove(id: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            include: { _count: { select: { messages: true, meetingParticipants: true, adminMeetings: true, createdGroups: true } } },
        });
        if (!user) throw new NotFoundException('Utilisateur introuvable');

        const hasHistory = Object.values(user._count).some((count) => count > 0);
        if (!hasHistory) {
            await this.prisma.$transaction([
                this.prisma.groupMember.deleteMany({ where: { userId: id } }),
                this.prisma.user.delete({ where: { id } }),
            ]);
            return { id, deleted: true, anonymized: false };
        }

        await this.prisma.$transaction([
            this.prisma.groupMember.deleteMany({ where: { userId: id } }),
            this.prisma.user.update({
                where: { id },
                data: {
                    email: `${id}${DELETED_DOMAIN}`,
                    firstName: 'Compte',
                    lastName: 'supprimé',
                    isAdmin: false,
                    password: await argon2.hash(randomBytes(32).toString('hex')),
                },
            }),
        ]);
        return { id, deleted: true, anonymized: true };
    }
}
