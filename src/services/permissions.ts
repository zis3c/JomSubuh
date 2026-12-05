import { useEffect, useState } from 'react';

export type PermState = 'granted' | 'denied' | 'prompt';

export function useDevicePermissions() {
  const [locationPerm, setLocationPerm] = useState<PermState>('prompt');
  const [cameraPerm, setCameraPerm] = useState<PermState>('prompt');

  useEffect(() => {
    if (!navigator.permissions?.query) return;

    const watchPerm = async (
      name: PermissionName,
      setter: (state: PermState) => void
    ) => {
      try {
        const status = await navigator.permissions.query({ name });
        setter(status.state as PermState);
        status.onchange = () => setter(status.state as PermState);
      } catch {
        // Some browsers (e.g. Safari) do not support querying 'camera'
      }
    };

    void watchPerm('geolocation', setLocationPerm);
    void watchPerm('camera' as PermissionName, setCameraPerm);
  }, []);

  return { locationPerm, cameraPerm, setLocationPerm, setCameraPerm };
}
