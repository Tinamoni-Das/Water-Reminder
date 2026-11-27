import { createContext, type PropsWithChildren, useContext, useLayoutEffect } from 'react';

import { useReminderSettings } from './reminder-provider';
import { useHydration } from './use-hydration';

const HydrationContext = createContext<ReturnType<typeof useHydration> | null>(null);

export function HydrationProvider({ children }: PropsWithChildren) {
  const { onWaterLogged, setGoalStatus } = useReminderSettings();
  const hydration = useHydration(onWaterLogged);
  const { day, total, goalMl, preferences } = hydration;
  const reached = total === undefined || preferences === undefined ? undefined : total >= goalMl;
  useLayoutEffect(() => {
    setGoalStatus({ day, reached });
  }, [day, reached, setGoalStatus]);
  return <HydrationContext.Provider value={hydration}>{children}</HydrationContext.Provider>;
}

export function useHydrationData() {
  const data = useContext(HydrationContext);
  if (!data) throw new Error('HydrationProvider is required.');
  return data;
}
