import { useColorScheme } from 'react-native';

/** Palette from demo/proposal-c2.html (royal / saffron / mint / coral on a cool paper ground). */
const light = {
  page: '#F7F8FB', surface: '#FFFFFF', sunken: '#EFF1F6', text: '#10131F', muted: '#586074', line: '#E3E6EE', line2: '#D3D8E3',
  royal: '#2238C9', royalInk: '#2238C9', royalSoft: '#E9ECFC', onRoyal: '#FFFFFF',
  saffron: '#F4B73F', saffronSoft: '#FDF3DC', onSaffron: '#10131F',
  night: '#141A33', night2: '#222A4D', onNight: '#EEF1FA', nightMuted: '#B4BBD3',
  mint: '#17A884', mintText: '#0B6E55', mintSoft: '#DFF5EE',
  coral: '#E8553A', coralText: '#B33A22', coralSoft: '#FDE8E3',
};
export type Palette = typeof light;
const dark: Palette = {
  ...light,
  page: '#0D1020', surface: '#151A2E', sunken: '#1D2339', text: '#EEF1FA', muted: '#A3AAC0', line: '#272E48', line2: '#343C5C',
  royal: '#3048D8', royalInk: '#A3B1FF', royalSoft: '#1B2352',
  saffronSoft: '#352B14', night: '#1A2142', night2: '#283160', mintText: '#52D8B0', mintSoft: '#0F3329', coralText: '#FF907A', coralSoft: '#3B1D17',
};

export const fonts = {
  display: 'ReemKufi_700Bold',
  displayMed: 'ReemKufi_500Medium',
  body: 'Almarai_400Regular',
  bodyBold: 'Almarai_700Bold',
};

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { c: isDark ? dark : light, isDark };
}
