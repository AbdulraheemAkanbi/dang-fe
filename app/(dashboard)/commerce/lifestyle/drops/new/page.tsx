import type { Metadata } from 'next';
import { DropForm } from '@/features/lifestyle/components/drop-form';

export const metadata: Metadata = { title: 'Create Drop' };

export default function CreateDropPage() {
  return <DropForm />;
}
