import type { Metadata } from 'next';
import { DropForm } from '@/features/lifestyle/components/drop-form';

export const metadata: Metadata = { title: 'Edit Drop' };

export default async function EditDropPage({ params }: { params: Promise<{ dropId: string }> }) {
  const { dropId } = await params;
  return <DropForm dropId={dropId} />;
}
