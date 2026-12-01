import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseInterceptors, UploadedFile, ForbiddenException, NotFoundException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { MeetingsService } from './meetings.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { MarkFormFilledDto } from './dto/add-patient-record.dto';
import { AdminOnly, CurrentUser } from '../auth/decorators';
import type { AuthUser } from '../auth/decorators';
import { isMeetingMember, isRoomAdmin, redactMeeting } from '../auth/access-rules';
import { PatientRecordsService } from '../patient-records/patient-records.service';

/**
 * Toute route qui lit ou modifie une réunion vérifie que l'utilisateur en fait partie,
 * et toute réunion renvoyée est débarrassée des dossiers qu'il n'a pas le droit de lire.
 */
@Controller('meetings')
export class MeetingsController {
    constructor(
        private readonly meetingsService: MeetingsService,
        private readonly patientRecordsService: PatientRecordsService,
    ) {}

    /** L'administrateur de la réunion est toujours l'utilisateur authentifié (sauf administrateur plateforme). */
    @Post()
    async create(@Body() createMeetingDto: CreateMeetingDto, @CurrentUser() me: AuthUser) {
        if (!me.isAdmin) createMeetingDto.roomAdmin = me.id;
        return redactMeeting(await this.meetingsService.create(createMeetingDto), me);
    }

    private async assertMember(meetingId: string, me: AuthUser) {
        const meeting: any = await this.meetingsService.findOne(meetingId);
        if (!isMeetingMember(meeting, me)) {
            throw new ForbiddenException("Vous ne participez pas à cette réunion");
        }
        return meeting;
    }

    /** Seul l'administrateur de la réunion (ou un administrateur plateforme) peut la modifier. */
    private async assertRoomAdmin(meetingId: string, me: AuthUser) {
        const meeting: any = await this.meetingsService.findOne(meetingId);
        if (!meeting) throw new NotFoundException('Réunion introuvable');
        if (!isRoomAdmin(meeting, me) && !me.isAdmin) {
            throw new ForbiddenException("Seul l'administrateur de la réunion peut effectuer cette action");
        }
    }

    /** Ne garde que les réunions de l'utilisateur (toutes pour un administrateur plateforme). */
    private onlyMine(meetings: any[], me: AuthUser) {
        return meetings.filter((m) => isMeetingMember(m, me)).map((m) => redactMeeting(m, me));
    }

    @Get()
    async findAll(@CurrentUser() me: AuthUser) {
        return this.onlyMine(await this.meetingsService.findAll(), me);
    }

    @Get('pending')
    async findPending(@CurrentUser() me: AuthUser) {
        return this.onlyMine(await this.meetingsService.findPending(), me);
    }

    @Post(':id/ensure-collaboration-room')
    async ensureCollaborationRoom(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertMember(id, me);
        return this.meetingsService.ensureCollaborationRoom(id);
    }

    @Post('repair-collaboration-ids')
    @AdminOnly()
    repairCollaborationIds() {
        return this.meetingsService.repairCollaborationIds();
    }

    @Get('room/:roomId')
    async findByRoomId(@Param('roomId') roomId: string, @CurrentUser() me: AuthUser) {
        const meeting: any = await this.meetingsService.findByRoomId(roomId);
        if (!isMeetingMember(meeting, me)) {
            throw new ForbiddenException("Vous ne participez pas à cette réunion");
        }
        return redactMeeting(meeting, me);
    }

    @Get(':id')
    async findOne(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        return redactMeeting(await this.assertMember(id, me), me);
    }

    @Get('participant/:participantId')
    async findByParticipant(@Param('participantId') participantId: string, @CurrentUser() me: AuthUser) {
        if (participantId !== me.id && !me.isAdmin) {
            throw new ForbiddenException('Vous ne pouvez consulter que vos propres réunions');
        }
        const meetings = await this.meetingsService.findByParticipant(participantId);
        return meetings.map((m: any) => redactMeeting(m, me));
    }

    @Patch(':id')
    async update(
        @Param('id') id: string,
        @Body() updateMeetingDto: UpdateMeetingDto,
        @CurrentUser() me: AuthUser,
        @Query('requesterId') _requesterId?: string
    ) {
        await this.assertRoomAdmin(id, me);
        return redactMeeting(await this.meetingsService.update(id, updateMeetingDto, me.isAdmin ? undefined : me.id), me);
    }

    @Delete(':id')
    async remove(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertRoomAdmin(id, me);
        return redactMeeting(await this.meetingsService.remove(id), me);
    }

    /** Un participant ne déclare que son propre dossier, et seulement un dossier qu'il a le droit de modifier. */
    @Post(':id/form-filled')
    async markFormFilled(
        @Param('id') id: string,
        @Body() markFormFilledDto: MarkFormFilledDto,
        @CurrentUser() me: AuthUser
    ) {
        await this.assertMember(id, me);
        if (markFormFilledDto.participantId !== me.id && !me.isAdmin) {
            throw new ForbiddenException('Vous ne pouvez déclarer que votre propre dossier');
        }
        await this.patientRecordsService.assertCanWrite(markFormFilledDto.patientRecordId, me);
        return redactMeeting(await this.meetingsService.markFormFilled(id, markFormFilledDto), me);
    }

    @Get(':id/participants-status')
    async getParticipantsStatus(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        const meeting = await this.assertMember(id, me);
        const participants = await this.meetingsService.getParticipantsStatus(id);
        return redactMeeting({ ...meeting, participants }, me).participants;
    }

    @Get(':id/patient-records')
    async getPatientRecords(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertMember(id, me);
        return this.meetingsService.getPatientRecordsForMeeting(id, me);
    }

    @Patch(':id/start')
    async startMeeting(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertMember(id, me);
        return redactMeeting(await this.meetingsService.startMeeting(id), me);
    }

    @Patch(':id/complete')
    async completeMeeting(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertMember(id, me);
        return redactMeeting(await this.meetingsService.completeMeeting(id), me);
    }

    @Patch(':id/cancel')
    async cancelMeeting(@Param('id') id: string, @CurrentUser() me: AuthUser) {
        await this.assertRoomAdmin(id, me);
        return redactMeeting(await this.meetingsService.cancelMeeting(id), me);
    }

    @Post(':id/participants')
    async addParticipant(
        @Param('id') id: string,
        @Body() body: { participantId: string; professionId: string },
        @CurrentUser() me: AuthUser
    ) {
        await this.assertRoomAdmin(id, me);
        return redactMeeting(await this.meetingsService.addParticipant(id, body.participantId, body.professionId), me);
    }

    @Delete(':id/participants/:participantId')
    async removeParticipant(
        @Param('id') id: string,
        @Param('participantId') participantId: string,
        @CurrentUser() me: AuthUser
    ) {
        // On peut toujours quitter soi-même une réunion dont on fait partie.
        if (participantId !== me.id) await this.assertRoomAdmin(id, me);
        else await this.assertMember(id, me);
        return redactMeeting(await this.meetingsService.removeParticipant(id, participantId), me);
    }

    @Post(':id/dicom')
    @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
    async uploadDicom(
        @Param('id') id: string,
        @UploadedFile() file: Express.Multer.File,
        @CurrentUser() me: AuthUser,
    ) {
        await this.assertMember(id, me);
        return this.meetingsService.uploadDicomToRoom(id, file);
    }

    @Patch(':id/participants/:participantId/visibility')
    async updateParticipantVisibility(
        @Param('id') id: string,
        @Param('participantId') participantId: string,
        @Body() body: { isVisible: boolean; showProfession?: boolean },
        @CurrentUser() me: AuthUser
    ) {
        await this.assertRoomAdmin(id, me);
        const meeting = await this.meetingsService.updateParticipantVisibility(
            id,
            participantId,
            body.isVisible,
            body.showProfession
        );
        return redactMeeting(meeting, me);
    }
}
