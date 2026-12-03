import { router } from 'expo-router';
import { useEffect } from 'react';
import { useStore } from '../state/store';

/** Decides where the app opens: onboarding the first time, the scan screen after that. */
export default function Gate() {
  const onboarded = useStore((s) => s.onboarded);
  useEffect(() => {
    router.replace(onboarded ? '/scan' : '/welcome');
  }, [onboarded]);
  return null;
}
