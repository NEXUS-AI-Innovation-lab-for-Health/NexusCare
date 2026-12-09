import { Controller, ForbiddenException, Get, NotFoundException, Param, StreamableFile } from '@nestjs/common';
import { createReadStream, existsSync, statSync } from 'fs';
import * as path from 'path';
import { CurrentUser } from '../auth/decorators';
import type { AuthUser } from '../auth/decorators';
import { PatientRecordsService } from './patient-records.service';

/** US-35 : les fichiers des dossiers ne sont plus publics. */
@Controller('uploads')
export class UploadsController {
  constructor(private readonly records: PatientRecordsService) {}

  @Get(':name')
  async download(@Param('name') name: string, @CurrentUser() me: AuthUser) {
    if (name !== path.basename(name) || name.startsWith('.')) throw new NotFoundException('Fichier introuvable');
    const location = path.join('/app/uploads', name);
    if (!existsSync(location) || !statSync(location).isFile()) throw new NotFoundException('Fichier introuvable');
    if (!(await this.records.canOpenFile(name, me))) throw new ForbiddenException("Vous n'avez pas accès à ce fichier");
    return new StreamableFile(createReadStream(location), {
      type: 'application/octet-stream',
      disposition: `attachment; filename="${encodeURIComponent(name.replace(/^.*__/, ''))}"`,
    });
  }
}
