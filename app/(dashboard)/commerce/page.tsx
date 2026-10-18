import { redirect } from 'next/navigation';

/** DANG Lifestyle is currently the only Commerce section. */
export default function CommercePage(): never {
  redirect('/commerce/lifestyle');
}
