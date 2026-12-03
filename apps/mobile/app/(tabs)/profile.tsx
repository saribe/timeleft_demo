import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useCatalog, useCatalogState } from '@/catalog/CatalogProvider';
import { restoreCityPreference } from '@/catalog/city-preference';
import { deviceCityPreference } from '@/catalog/city-preference-device';
import { ProfileScreen } from '@/components/ProfileScreen';

export default function ProfileRoute() {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [city, setCity] = useState<{ city: string; country: string }>();

  useFocusEffect(useCallback(() => {
    if (state.status !== 'ready') return;
    let active = true;
    void restoreCityPreference(deviceCityPreference, catalog).then((selection) => {
      if (active) setCity(selection);
    });
    return () => { active = false; };
  }, [catalog, state.status]));

  return <ProfileScreen city={city} />;
}
