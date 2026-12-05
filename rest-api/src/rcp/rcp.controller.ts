import { Body, Controller, Delete, Get, Param, Patch, Post, Put, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { createReadStream } from 'fs';
import { CurrentUser } from '../auth/decorators';
import type { AuthUser } from '../auth/decorators';
import { RcpService } from './rcp.service';
import { AttachmentsService, MAX_ATTACHMENT_BYTES } from './attachments.service';
import { CreateCaseDto, OrderCasesDto, ReportDto, TransmissionDto, UpdateCaseDto, ValidateCaseDto } from './rcp.dto';

/** Suivi d'une réunion de concertation : ordre du jour, avis, présence, compte rendu et pièces jointes. */
@Controller('meetings/:meetingId')
export class RcpController {
    constructor(private readonly rcp: RcpService, private readonly attachments: AttachmentsService) {}

    @Get('rcp')
    overview(@Param('meetingId') meetingId: string, @CurrentUser() me: AuthUser) {
        return this.rcp.overview(meetingId, me);
    }

    @Post('cases')
    addCase(@Param('meetingId') meetingId: string, @Body() dto: CreateCaseDto, @CurrentUser() me: AuthUser) {
        return this.rcp.addCase(meetingId, dto, me);
    }

    @Put('cases-order')
    orderCases(@Param('meetingId') meetingId: string, @Body() dto: OrderCasesDto, @CurrentUser() me: AuthUser) {
        return this.rcp.orderCases(meetingId, dto.ids, me);
    }

    @Patch('cases/:caseId')
    updateCase(@Param('meetingId') meetingId: string, @Param('caseId') caseId: string, @Body() dto: UpdateCaseDto, @CurrentUser() me: AuthUser) {
        return this.rcp.updateCase(meetingId, caseId, dto, me);
    }

    @Delete('cases/:caseId')
    removeCase(@Param('meetingId') meetingId: string, @Param('caseId') caseId: string, @CurrentUser() me: AuthUser) {
        return this.rcp.removeCase(meetingId, caseId, me);
    }

    @Post('cases/:caseId/validate')
    validate(@Param('meetingId') meetingId: string, @Param('caseId') caseId: string, @Body() dto: ValidateCaseDto, @CurrentUser() me: AuthUser) {
        return this.rcp.validateCase(meetingId, caseId, dto.justification, me);
    }

    @Post('cases/:caseId/transmissions')
    transmit(@Param('meetingId') meetingId: string, @Param('caseId') caseId: string, @Body() dto: TransmissionDto, @CurrentUser() me: AuthUser) {
        return this.rcp.addTransmission(meetingId, caseId, dto.recipient, me);
    }

    @Put('report')
    saveReport(@Param('meetingId') meetingId: string, @Body() dto: ReportDto, @CurrentUser() me: AuthUser) {
        return this.rcp.saveReport(meetingId, dto.content, me);
    }

    @Get('attachments')
    listAttachments(@Param('meetingId') meetingId: string, @CurrentUser() me: AuthUser) {
        return this.attachments.list(meetingId, me);
    }

    @Post('attachments')
    @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_ATTACHMENT_BYTES } }))
    addAttachment(@Param('meetingId') meetingId: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() me: AuthUser) {
        return this.attachments.add(meetingId, file, me);
    }

    @Get('attachments/:attachmentId/file')
    async download(@Param('meetingId') meetingId: string, @Param('attachmentId') id: string, @CurrentUser() me: AuthUser) {
        const found = await this.attachments.open(meetingId, id, me);
        return new StreamableFile(createReadStream(found.location), {
            type: found.mimeType,
            disposition: `attachment; filename*=UTF-8''${encodeURIComponent(found.originalName)}`,
        });
    }

    @Delete('attachments/:attachmentId')
    removeAttachment(@Param('meetingId') meetingId: string, @Param('attachmentId') id: string, @CurrentUser() me: AuthUser) {
        return this.attachments.remove(meetingId, id, me);
    }
}
