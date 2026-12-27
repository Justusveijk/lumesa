import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useFeature } from '../../components/Feature';
import { Feedback } from '../../components/Feedback';
import { Lamp, type LampMood } from '../../components/Lamp';
import { Body, Box, Caps, Chip, Cta, Divider, Fine, H1, H2, Pill, Row, Screen, Stat, Strong, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { plateNames, tasteTitle } from '../../engine/lines';
import { lampLevel, leanings, platesOf } from '../../engine/taste';
import { BAR_SPACE } from '../../nav';
import type { DrinkStyle, Feature } from '../../engine/types';
import { inviteLink, myInvite, type MyInvite } from '../../services/invites';
import { ateAt, reopenVisit, stats, useStore } from '../../state/store';
import { useTheme } from '../../theme';

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export default function You() {
  const theme = useTheme();
  const profile = useStore((s) => s.profile);
  const visits = useStore((s) => s.visits);
  const palate = useStore((s) => s.palate);
  const palateOn = useFeature('palate');
  const inviteOn = useFeature('invite');
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const account = useStore((s) => s.account);
  const person = useStore((s) => s.person);
  const [lampMood, setLampMood] = useState<LampMood>('idle');
  const [help, setHelp] = useState(false);
  const level = lampLevel(profile);
  const st = stats(visits);
  const toJudge = ateAt(visits).find((v) => !v.verdict);
  const h = copy.you.statsHelp;
  const liked = (Object.entries(profile.drinks ?? {}) as [DrinkStyle, boolean][])
    .filter(([, v]) => v)
    .map(([k]): string | undefined => copy.drinks.styles[k]?.[0])
    .filter((n): n is string => !!n);
  const wants = Object.entries(profile.wants ?? {}) as [Feature, 1 | -1][];
  const words = copy.taste.words;
  // What they said comes first, then what Lumesa noticed. A few is enough here; the rest is on the taste page.
  const told = [
    ...wants.filter(([, w]) => w === 1).map(([f]) => `+ ${words[f]}`),
    ...wants.filter(([, w]) => w === -1).map(([f]) => `− ${words[f]}`),
    ...leanings(profile).likes.map((f) => words[f]),
  ].slice(0, 6);
  const SHOW = 5;
  const accountId = account?.id;
  useEffect(() => {
    if (!inviteOn || !accountId) return;
    let alive = true;
    myInvite().then((i) => alive && setInvite(i)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [inviteOn, accountId]);
  const ci = copy.invite;
  const tag = (label: string) => (
    <View key={label} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: theme.line, justifyContent: 'center' }}>
      <Fine style={{ color: theme.text }}>{label}</Fine>
    </View>
  );

  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <TopBar left={person.name || copy.you.title} right={<Pill label={copy.you.settings} onPress={() => router.push('/settings')} />} />

      {/* Who you are at the table: the lamp, your taste, and how often I've been right. */}
      <Row gap={18}>
        <Lamp size={56} level={level} mood={toJudge ? lampMood : 'idle'} style={{ margin: 8 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Caps>{copy.you.tasteLabel}</Caps>
          <H1 style={{ fontSize: 34, lineHeight: 36 }}>{tasteTitle(profile)}</H1>
          {st.judged > 0 ? <Fine>{copy.you.score(st.right, st.judged)}</Fine> : null}
        </View>
      </Row>

      {/* What the picks are made of, and where to change it. */}
      <Box>
        {told.length > 0 ? <Row wrap gap={8}>{told.map(tag)}</Row> : <Body>{copy.taste.boxEmpty}</Body>}
        <Cta label={copy.tune.open} onPress={() => router.push('/taste')} />
      </Box>

      <Pressable onPress={() => setHelp((v) => !v)} accessibilityRole="button" accessibilityHint={copy.you.statsToggle}>
        <Row gap={12} style={{ justifyContent: 'center' }}>
          <Stat value={String(st.visited)} label={copy.you.stats.visited(st.visited)} />
          <Stat value={String(st.first)} label={copy.you.stats.first} />
          <Stat value={String(st.wildcards)} label={copy.you.stats.wildcards(st.wildcards)} />
        </Row>
      </Pressable>
      {help ? (
        <Box>
          {[h.visited, h.first, h.wildcards].map(([title, text]) => (
            <Body key={title} style={{ fontSize: 14, lineHeight: 20 }}>
              <Strong style={{ fontSize: 14 }}>{title} </Strong>
              {text}
            </Body>
          ))}
        </Box>
      ) : null}

      {toJudge ? <Feedback key={toJudge.id} visit={toJudge} onMood={setLampMood} /> : null}

      {visits.length > 0 ? (
        <View>
          <Caps style={{ paddingBottom: 10 }}>{copy.you.past}</Caps>
          {visits.slice(0, 3).map((v) => (
            <View key={v.id}>
              <Divider />
              <Pressable
                onPress={() => {
                  if (reopenVisit(v.id)) router.push('/reveal');
                }}
                accessibilityRole="button"
                accessibilityHint={copy.you.pastHint}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Strong>{plateNames(platesOf(v.picks[v.chosen] ?? v.picks[0]))}</Strong>
                    {v.place || v.looked ? <Fine>{[v.place, v.looked ? copy.you.justLooked : ''].filter(Boolean).join(' · ')}</Fine> : null}
                  </View>
                  <Fine>{when(v.date)}</Fine>
                </Row>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <Box>
        <H2>{liked.length ? copy.you.drinksSetTitle : copy.you.drinksTitle}</H2>
        {liked.length ? (
          <Row wrap gap={8}>
            {liked.slice(0, SHOW).map(tag)}
            {liked.length > SHOW ? tag(copy.you.drinksMore(liked.length - SHOW)) : null}
          </Row>
        ) : null}
        <Row>
          <Pill label={liked.length ? copy.you.drinksEdit : copy.you.drinksCta} onPress={() => router.push('/drinks')} />
        </Row>
      </Box>

      {palateOn ? (
        <Box>
          <H2>{copy.you.palateTitle}</H2>
          <Row wrap gap={8}>
            {copy.you.cuisines.map((c) => (
              <Chip key={c} small label={c} on={palate.includes(c)} onPress={() => router.push({ pathname: '/swipes', params: { cuisine: c } })} />
            ))}
          </Row>
        </Box>
      ) : null}

      {inviteOn ? (
        <Box>
          <H2>{ci.title}</H2>
          <Body style={{ fontSize: 15 }}>{ci.sub}</Body>
          {invite ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <Caps>{ci.yourCode}</Caps>
                <Strong style={{ fontSize: 20, letterSpacing: 3 }}>{invite.code}</Strong>
              </Row>
              {invite.joined > 0 ? <Fine>{ci.joined(invite.joined)}</Fine> : null}
              {invite.banked > 0 ? <Fine>{`${ci.banked(invite.banked)}. ${ci.bankedNote}`}</Fine> : null}
              <Row wrap gap={8}>
                <Pill label={ci.share} onPress={() => Share.share({ message: ci.message(invite.code, inviteLink(invite.code)) }).catch(() => {})} />
                <Pill label={ci.gotCode} onPress={() => router.push('/invite')} />
              </Row>
            </>
          ) : (
            <Row wrap gap={8}>
              <Pill label={ci.gotCode} onPress={() => router.push('/invite')} />
            </Row>
          )}
        </Box>
      ) : null}

      {!account ? (
        <Row>
          <Pill label={copy.you.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'you' } })} />
        </Row>
      ) : null}
    </Screen>
  );
}
