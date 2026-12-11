import { OperacionesApp } from '@/features/inventarios/components/OperacionesApp';

export default async function ImportacionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parametros = await searchParams;
  const id = typeof parametros.id === 'string' ? parametros.id : undefined;
  const trabajoId = typeof parametros.trabajo === 'string' ? parametros.trabajo : undefined;
  return <OperacionesApp key={id ?? 'nueva-importacion'} view="bodega" importacionBodega={{ id, trabajoId }} />;
}
