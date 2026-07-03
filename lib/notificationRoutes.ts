import { routes } from './routes';
import type { AdminNotification } from './api/notifications';

export function getAdminNotificationHref(notification: AdminNotification): string {
  const params = new URLSearchParams();

  switch (notification.type) {
    case 'facility_created': {
      if (notification.companyId) params.set('companyId', notification.companyId);
      if (notification.companyName) params.set('companyName', notification.companyName);
      if (notification.shelterId) params.set('shelterId', notification.shelterId);
      const qs = params.toString();
      return qs ? `${routes.shelters}?${qs}` : routes.shelters;
    }
    case 'device_delete_requested': {
      params.set('tab', 'deleteRequests');
      if (notification.companyId) params.set('companyId', notification.companyId);
      if (notification.companyName) params.set('companyName', notification.companyName);
      if (notification.shelterId) params.set('shelterId', notification.shelterId);
      return `${routes.machines}?${params.toString()}`;
    }
    case 'department_created': {
      if (notification.companyId) params.set('companyId', notification.companyId);
      if (notification.companyName) params.set('companyName', notification.companyName);
      if (notification.shelterId) {
        params.set('shelterId', notification.shelterId);
        params.set('openFacility', notification.shelterId);
      }
      if (notification.shelterName) params.set('facilityName', notification.shelterName);
      const qs = params.toString();
      return qs ? `${routes.departmentRequests}?${qs}` : routes.departmentRequests;
    }
    default:
      return routes.dashboard;
  }
}
