import { Linking } from 'react-native';
import { copy } from '../copy/en';
import { config } from '../services/config';
import { markSeen, PRIVACY_NOTICE, useStore } from '../state/store';
import { Body, Box, H2, Pill, Row } from './ui';

/** True for people who were already using Lumesa when the privacy policy changed, until they've dealt with the notice. */
export const usePrivacyNotice = () => useStore((s) => s.hydrated && s.onboarded && !s.seen.includes(PRIVACY_NOTICE));

/** Says once that the privacy policy changed. Reading it or "Got it" both put it away for good. */
export function PrivacyNotice() {
  const c = copy.privacyNotice;
  const done = () => markSeen(PRIVACY_NOTICE);
  return (
    <Box>
      <H2>{c.title}</H2>
      <Body>{c.text}</Body>
      <Row wrap gap={8}>
        <Pill
          label={c.read}
          onPress={() => {
            Linking.openURL(config.privacyUrl).then(done).catch(() => {});
          }}
        />
        <Pill label={c.ok} onPress={done} />
      </Row>
    </Box>
  );
}
