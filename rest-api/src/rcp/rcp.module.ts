import { Module } from '@nestjs/common';
import { MeetingsModule } from '../meetings/meetings.module';
import { RcpController } from './rcp.controller';
import { RcpService } from './rcp.service';
import { AttachmentsService } from './attachments.service';

@Module({
    imports: [MeetingsModule],
    controllers: [RcpController],
    providers: [RcpService, AttachmentsService],
})
export class RcpModule {}
