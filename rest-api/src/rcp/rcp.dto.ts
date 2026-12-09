import { ArrayNotEmpty, IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const CASE_STATUSES = ['a_examiner', 'examine', 'reporte'];

export class CreateCaseDto {
    @IsString() @MaxLength(100)
    patientFirstName: string;

    @IsString() @MaxLength(100)
    patientLastName: string;

    @IsOptional() @IsString() @MaxLength(2000)
    question?: string;
}

export class UpdateCaseDto {
    @IsOptional() @IsString() @MaxLength(100)
    patientFirstName?: string;

    @IsOptional() @IsString() @MaxLength(100)
    patientLastName?: string;

    @IsOptional() @IsString() @MaxLength(2000)
    question?: string;

    @IsOptional() @IsIn(CASE_STATUSES)
    status?: string;

    @IsOptional() @IsString() @MaxLength(5000)
    proposal?: string;

    @IsOptional() @IsString() @MaxLength(200)
    responsible?: string;

    /** Date au format AAAA-MM-JJ ; chaîne vide pour l'effacer. */
    @IsOptional() @IsString() @MaxLength(10)
    dueDate?: string;
}

export class OrderCasesDto {
    @IsArray() @ArrayNotEmpty() @IsString({ each: true })
    ids: string[];
}

export class ValidateCaseDto {
    @IsOptional() @IsString() @MaxLength(1000)
    justification?: string;
}

export class TransmissionDto {
    @IsString() @MaxLength(200)
    recipient: string;
}

export class ReportDto {
    @IsString() @MaxLength(50000)
    content: string;
}
