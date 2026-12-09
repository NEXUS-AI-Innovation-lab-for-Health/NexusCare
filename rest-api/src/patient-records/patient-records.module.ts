import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { PatientRecordsController } from './patient-records.controller';
import { PatientRecordsService } from './patient-records.service';
import { UploadsController } from './uploads.controller';

@Module({
  imports: [
    MulterModule.register({
      storage: diskStorage({
        destination: '/app/uploads',
        filename: (req, file, cb) => {
          // L'identifiant du déposant fait partie du nom : il sert au contrôle d'accès.
          cb(null, `${(req as any).user.id}__${uuidv4()}${extname(file.originalname)}`);
        },
      }),
    }),
  ],
  controllers: [PatientRecordsController, UploadsController],
  providers: [PatientRecordsService],
  exports: [PatientRecordsService],
})
export class PatientRecordsModule {}
