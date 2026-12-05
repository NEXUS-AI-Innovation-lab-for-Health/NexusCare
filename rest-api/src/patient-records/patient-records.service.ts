import { ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { serializePatientRecord } from '../common/serializers/serializers';
import { seedPatientRecords } from './seed-data';
import type { AuthUser } from '../auth/decorators';

/** Champ interne mémorisant le créateur d'un dossier. Le client ne peut ni le lire ni l'écrire. */
const OWNER_FIELD = '_ownerId';

/**
 * Droits sur un dossier patient :
 * - écrire : son créateur, le participant qui l'a rattaché à une réunion, un administrateur plateforme ;
 * - lire : les mêmes, l'administrateur d'une réunion où il est rattaché, et les autres participants
 *   de cette réunion tant que son auteur n'est pas masqué (US-17).
 * Un dossier sans créateur connu et rattaché à aucune réunion est réservé à l'administrateur plateforme.
 */
@Injectable()
export class PatientRecordsService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    const count = await this.prisma.patientRecord.count();
    if (count === 0) {
      for (const record of seedPatientRecords) {
        const { profession, ...dynamicData } = record;
        await this.prisma.patientRecord.create({
          data: { profession, data: dynamicData },
        });
      }
      console.log('✓ Données patient records importées depuis seedData');
    }
  }

  private findLinks(recordIds: string[]) {
    return this.prisma.meetingParticipant.findMany({
      where: { patientRecordId: { in: recordIds } },
      include: { meeting: { include: { participants: { select: { userId: true } } } } },
    });
  }

  private canWrite(record: any, links: any[], me: AuthUser) {
    return me.isAdmin
      || (record.data as any)?.[OWNER_FIELD] === me.id
      || links.some((l) => l.userId === me.id);
  }

  private canRead(record: any, links: any[], me: AuthUser) {
    return this.canWrite(record, links, me) || links.some((l) =>
      l.meeting.roomAdminId === me.id
      || (l.isVisible && l.meeting.participants.some((p: any) => p.userId === me.id)));
  }

  private async load(id: string) {
    const record = await this.prisma.patientRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Dossier introuvable');
    return { record, links: await this.findLinks([id]) };
  }

  /**
   * Un fichier de dossier est ouvert à la personne qui l'a déposé, à l'administrateur plateforme et à qui peut
   * lire un dossier qui le cite. Le nom porte l'identifiant du déposant : citer le fichier d'autrui dans son
   * propre dossier ne donne aucun droit. (Les anciens fichiers, sans cet identifiant, suivent le dossier qui les cite.)
   */
  async canOpenFile(name: string, me: AuthUser) {
    const uploader = name.includes('__') ? name.split('__')[0] : null;
    if (me.isAdmin || uploader === me.id) return true;
    const pattern = `%/uploads/${name.replace(/[\\%_]/g, '\\$&')}%`;
    const found = await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM patient_records WHERE data::text LIKE ${pattern}`;
    for (const { id } of found) {
      const { record, links } = await this.load(id);
      const fromUploader = !uploader || (record.data as any)?.[OWNER_FIELD] === uploader || links.some((l) => l.userId === uploader);
      if (fromUploader && this.canRead(record, links, me)) return true;
    }
    return false;
  }

  async assertCanWrite(id: string, me: AuthUser) {
    const { record, links } = await this.load(id);
    if (!this.canWrite(record, links, me)) {
      throw new ForbiddenException("Vous n'avez pas le droit de modifier ce dossier");
    }
  }

  async getAll(me: AuthUser) {
    const records = await this.prisma.patientRecord.findMany();
    const links = await this.findLinks(records.map((r) => r.id));
    return records
      .filter((r) => this.canRead(r, links.filter((l) => l.patientRecordId === r.id), me))
      .map(serializePatientRecord);
  }

  async findById(id: string, me: AuthUser) {
    const { record, links } = await this.load(id);
    if (!this.canRead(record, links, me)) {
      throw new ForbiddenException("Vous n'avez pas le droit de consulter ce dossier");
    }
    return serializePatientRecord(record);
  }

  async create(data: Record<string, any>, me: AuthUser) {
    const { profession, [OWNER_FIELD]: _ignored, ...dynamicData } = data;
    const record = await this.prisma.patientRecord.create({
      data: {
        profession: profession || 'Patient',
        data: { ...dynamicData, [OWNER_FIELD]: me.id },
      },
    });
    return serializePatientRecord(record);
  }

  async update(id: string, data: Record<string, any>, me: AuthUser) {
    await this.assertCanWrite(id, me);
    const existing = await this.prisma.patientRecord.findUnique({
      where: { id },
    });
    const { profession, [OWNER_FIELD]: _ignored, id: _id, createdAt, updatedAt, ...dynamicFields } = data;
    // US-15 / US-16 : l'écran envoie le dossier complet, un champ absent a donc été supprimé.
    const owner = (existing?.data as any)?.[OWNER_FIELD];
    const record = await this.prisma.patientRecord.update({
      where: { id },
      data: {
        ...(profession && { profession }),
        data: { ...dynamicFields, ...(owner && { [OWNER_FIELD]: owner }) },
      },
    });
    return serializePatientRecord(record);
  }

  async deleteById(id: string, me: AuthUser) {
    await this.assertCanWrite(id, me);
    return serializePatientRecord(await this.prisma.patientRecord.delete({ where: { id } }));
  }
}
