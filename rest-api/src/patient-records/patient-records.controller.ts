import { Controller, Get, Post, Put, Delete, Param, HttpException, HttpStatus, Req, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PatientRecordsService } from './patient-records.service';
import { CurrentUser } from '../auth/decorators';
import type { AuthUser } from '../auth/decorators';
import type { Request } from 'express';

/** Les droits de lecture et d'écriture sont vérifiés dans le service. */
@Controller('patient-records')
export class PatientRecordsController {
  constructor(private readonly patientRecordsService: PatientRecordsService) {}

  /** Transforme une erreur technique en réponse 500 sans masquer les refus (403) ni les 404. */
  private async run<T>(action: () => Promise<T>, message: string): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      console.error(message, error);
      throw new HttpException(message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get()
  async getAllPatientRecords(@CurrentUser() me: AuthUser) {
    return await this.patientRecordsService.getAll(me);
  }

  @Get(':id')
  async getPatientRecord(@Param('id') id: string, @CurrentUser() me: AuthUser) {
    return await this.patientRecordsService.findById(id, me);
  }

  @Post()
  async createPatientRecord(@Req() req: Request, @CurrentUser() me: AuthUser) {
    return this.run(() => this.patientRecordsService.create(req.body, me), 'Failed to create patient record');
  }

  @Put(':id')
  async updatePatientRecord(@Param('id') id: string, @Req() req: Request, @CurrentUser() me: AuthUser) {
    return this.run(() => this.patientRecordsService.update(id, req.body, me), 'Failed to update patient record');
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new HttpException('No file provided', HttpStatus.BAD_REQUEST);
    return { url: `/uploads/${file.filename}`, originalName: file.originalname };
  }

  @Delete(':id')
  async deletePatientRecord(@Param('id') id: string, @CurrentUser() me: AuthUser) {
    return this.run(() => this.patientRecordsService.deleteById(id, me), 'Failed to delete patient record');
  }
}
