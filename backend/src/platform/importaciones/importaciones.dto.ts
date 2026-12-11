import { IsArray, IsIn, IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength, ArrayMaxSize, ArrayMinSize } from 'class-validator';

export class CrearImportacionDto {
  @IsUUID() archivoId!: string;
  @IsString() @Matches(/^[A-Z][A-Z0-9_]{1,63}$/) fuente!: string;
  @IsOptional() @IsObject() opciones?: Record<string, unknown>;
}
export class DecisionImportacionDto {
  @IsIn(['CONFIRMAR', 'OMITIR']) decision!: 'CONFIRMAR' | 'OMITIR';
}
export class ConsolidarImportacionDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all', { each: true }) registros!: string[];
  @IsString() @MaxLength(128) @Matches(/\S/) claveIdempotencia!: string;
}

export class DecisionesLoteImportacionDto extends DecisionImportacionDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all', { each: true }) registros!: string[];
}
