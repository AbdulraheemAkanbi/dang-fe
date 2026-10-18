import type { Metadata } from 'next';
import { NotificationSettingsScreen } from '@/features/notifications/components/notification-settings-screen';

export const metadata: Metadata = { title: 'Notification settings' };

export default function NotificationSettingsPage() {
  return <NotificationSettingsScreen />;
}
