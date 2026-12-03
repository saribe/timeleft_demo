import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';

import { useToast } from './useToast';

function ProfileRow({ icon, title, detail, onPress }: { icon: SymbolViewProps['name']; title: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" className="flex-row items-center gap-md border-b-thin border-line-subtle px-md py-md" onPress={onPress}>
      <SymbolView name={icon} tintColor={colors.content.placeholder} size={24} />
      <View className="flex-1">
        <Text className="type-body-lg-strong text-content">{title}</Text>
        {detail ? <Text className="type-body-lg text-content-placeholder">{detail}</Text> : null}
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={colors.content.secondary} size={18} />
    </Pressable>
  );
}

export function ProfileScreen({ city }: { city?: { city: string; country: string } }) {
  const { showToast, toast } = useToast();
  const router = useRouter();
  const sections: { title: string; rows: { icon: SymbolViewProps['name']; title: string; detail?: string }[] }[] = [
    { title: 'Account', rows: [{ icon: { ios: 'person', android: 'person_outline', web: 'person_outline' }, title: 'Login and Security' }] },
      { title: 'Preferences', rows: [
      { icon: { ios: 'globe', android: 'public', web: 'public' }, title: 'City', detail: `${city?.city ?? 'Lisbon'}, ${city?.country ?? 'Portugal'}${(city?.country ?? 'Portugal') === 'Portugal' ? ' 🇵🇹' : ''}` },
      { icon: { ios: 'character.bubble', android: 'translate', web: 'translate' }, title: 'App Language', detail: 'English 🇺🇸🇬🇧' },
      { icon: { ios: 'bell', android: 'notifications_none', web: 'notifications_none' }, title: 'Notification Preferences' },
    ] },
    { title: 'Subscription & Payments', rows: [{ icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }, title: 'Subscribe to Timeleft' }] },
    { title: 'Resources', rows: [{ icon: { ios: 'questionmark.circle', android: 'help_outline', web: 'help_outline' }, title: 'Help center' }, { icon: { ios: 'doc.text', android: 'description', web: 'description' }, title: 'Terms and privacy' }] },
  ];

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-lg px-screen-x pb-xl pt-0">
        <Text accessibilityRole="header" className="type-title-screen text-content">Profile</Text>
        <Pressable accessibilityRole="button" onPress={() => showToast()} className="flex-row items-center gap-md">
          <View className="h-5xl w-5xl items-center justify-center rounded-full bg-category-dinner-bg">
            <Image source={require('../assets/images/timeleft-mascot.png')} className="h-full w-full" resizeMode="contain" />
          </View>
          <View className="flex-1">
            <Text className="type-title-section text-content">Samuel</Text>
            <Text className="type-body-lg-strong text-content-secondary">Edit profile　›</Text>
          </View>
        </Pressable>
        <View className="flex-row gap-lg">
          <Text className="type-body-lg-strong text-content">0 <Text className="text-content-tertiary">Events</Text></Text>
          <Text className="type-body-lg-strong text-content">0 <Text className="text-content-tertiary">People met</Text></Text>
        </View>
        {sections.map((section) => (
          <View key={section.title} className="gap-sm">
            <Text className="type-body-lg-strong text-content-secondary">{section.title}</Text>
            <View className="overflow-hidden rounded-xl bg-surface px-md">
              {section.rows.map((row) => <ProfileRow key={row.title} {...row} onPress={() => row.title === 'City' ? router.push('../city') : showToast()} />)}
            </View>
          </View>
        ))}
      </ScrollView>
      {toast}
    </SafeAreaView>
  );
}
