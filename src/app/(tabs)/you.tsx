import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SoonBadge, useFeature } from '../../components/Feature';
import { Feedback } from '../../components/Feedback';
import { Lamp } from '../../components/Lamp';
import { Body, Box, Caps, Chip, Divider, Fine, H1, H2, Pill, Row, Screen, Stack, Stat, Strong, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { tasteTitle } from '../../engine/lines';
import { lampLevel } from '../../engine/taste';
import { BAR_SPACE } from '../../nav';
import type { DrinkStyle } from '../../engine/types';
import { resetTaste, stats, useStore } from '../../state/store';
import { useTheme } from '../../theme';

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export default function You() {
  const theme = useTheme();
  const profile = useStore((s) => s.profile);
  const visits = useStore((s) => s.visits);
  const palate = useStore((s) => s.palate);
  const palateOn = useFeature('palate');
  const account = useStore((s) => s.account);
  const person = useStore((s) => s.person);
  const [help, setHelp] = useState(false);
  const level = lampLevel(profile);
  const st = stats(visits);
  const toJudge = visits.find((v) => !v.verdict);
  const h = copy.you.statsHelp;
  const liked = (Object.entries(profile.drinks ?? {}) as [DrinkStyle, boolean][])
    .filter(([, v]) => v)
    .map(([k]): string | undefined => copy.drinks.styles[k]?.[0])
    .filter((n): n is string => !!n);
  const SHOW = 5;
  const tag = (label: string) => (
    <View key={label} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: theme.line, justifyContent: 'center' }}>
      <Fine style={{ color: theme.text }}>{label}</Fine>
    </View>
  );

  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <TopBar left={person.name || copy.you.title} right={account ? (person.handle ? `@${person.handle}` : <Pill label={copy.you.addName} onPress={() => router.push('/name')} />) : copy.you.guest} />

      <Row gap={0} style={{ marginHorizontal: -34, marginVertical: -20 }}>
        <Lamp size={64} level={level} style={{ margin: 34 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Caps>{copy.you.lampLabel}</Caps>
          <Body style={{ fontSize: 14, lineHeight: 20 }}>{copy.you.lampLevels[level - 1]}</Body>
        </View>
      </Row>

      <Stack gap={8}>
        <Caps>{copy.you.tasteLabel}</Caps>
        <H1>{tasteTitle(profile)}</H1>
        <Body>{st.judged === 0 ? copy.you.scoreNone : copy.you.score(st.right, st.judged)}</Body>
      </Stack>

      <Stack center>
        <Row gap={12}>
          <Stat value={String(st.visited)} label={copy.you.stats.visited} />
          <Stat value={String(st.first)} label={copy.you.stats.first} />
          <Stat value={String(st.wildcards)} label={copy.you.stats.wildcards} />
        </Row>
        <Pill label={copy.you.statsToggle} onPress={() => setHelp((v) => !v)} />
        {help ? (
          <Box style={{ alignSelf: 'stretch' }}>
            {[h.visited, h.first, h.wildcards].map(([title, text]) => (
              <Body key={title} style={{ fontSize: 14, lineHeight: 20 }}>
                <Strong style={{ fontSize: 14 }}>{title} </Strong>
                {text}
              </Body>
            ))}
          </Box>
        ) : null}
      </Stack>

      {toJudge ? <Feedback key={toJudge.id} visit={toJudge} /> : null}

      <View>
        <Caps style={{ paddingBottom: 10 }}>{copy.you.past}</Caps>
        {visits.length === 0 ? <Fine>{copy.you.pastEmpty}</Fine> : null}
        {visits.slice(0, 5).map((v) => (
          <View key={v.id}>
            <Divider />
            <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{(v.picks[v.chosen] ?? v.picks[0]).dish.name}</Strong>
                {v.place ? <Fine>{v.place}</Fine> : null}
              </View>
              <Fine>{when(v.date)}</Fine>
            </Row>
          </View>
        ))}
      </View>

      <Box>
        <Caps>{copy.you.drinksLabel}</Caps>
        <H2>{liked.length ? copy.you.drinksSetTitle : copy.you.drinksTitle}</H2>
        {liked.length ? (
          <Row wrap gap={8}>
            {liked.slice(0, SHOW).map(tag)}
            {liked.length > SHOW ? tag(copy.you.drinksMore(liked.length - SHOW)) : null}
          </Row>
        ) : (
          <Body style={{ fontSize: 15, lineHeight: 21 }}>{copy.you.drinksNone}</Body>
        )}
        <Row>
          <Pill label={liked.length ? copy.you.drinksEdit : copy.you.drinksCta} onPress={() => router.push('/drinks')} />
        </Row>
      </Box>

      <Box>
        <Row gap={10}>
          <Caps>{copy.you.palateLabel}</Caps>
          {palateOn ? null : <SoonBadge />}
        </Row>
        <H2>{copy.you.palateTitle}</H2>
        <Body style={{ fontSize: 15, lineHeight: 21 }}>{palateOn ? copy.palate.tap : copy.you.palateSub}</Body>
        <Row wrap gap={8}>
          {copy.you.cuisines.map((c) =>
            palateOn ? (
              <Chip key={c} small label={c} on={palate.includes(c)} onPress={() => router.push({ pathname: '/swipes', params: { cuisine: c } })} />
            ) : (
              <View key={c} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: theme.line, justifyContent: 'center' }}>
                <Fine style={{ color: theme.text }}>{c}</Fine>
              </View>
            ),
          )}
        </Row>
      </Box>

      <Row wrap>
        <Pill
          label={copy.you.redoTaste}
          onPress={() => {
            resetTaste();
            router.push({ pathname: '/swipes', params: { redo: '1' } });
          }}
        />
        <Pill label={copy.you.editRules} onPress={() => router.push({ pathname: '/rules', params: { edit: '1' } })} />
        {account ? <Pill label={person.name || person.handle ? copy.you.editName : copy.you.addName} onPress={() => router.push('/name')} /> : null}
        {!account ? <Pill label={copy.you.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'you' } })} /> : null}
        <Pill label={copy.you.settings} onPress={() => router.push('/settings')} />
      </Row>
    </Screen>
  );
}
