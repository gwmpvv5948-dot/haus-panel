// The cutouts use the opposite winding so HA can tint the entire icon.
const hut = {
  viewBox: '0 0 110 110',
  path: 'M5 45L51 6Q55 3 59 6L77 21V13H90V32L106 45Q114 54 103 58L93 51V91Q93 97 86 97H83V101Q76 108 66 101V97H44V101Q34 108 27 101V97H24Q17 97 17 91V51L7 58Q-4 54 5 45ZM32 61a9 9 0 1 0 18 0a9 9 0 1 0-18 0M60 61a9 9 0 1 0 18 0a9 9 0 1 0-18 0M40 77Q55 99 70 77Z',
}
window.customIcons ??= {}
window.customIcons.huettchen = {
  getIcon: async (name) => name === 'haus' ? hut : undefined,
  getIconList: async () => [{ name: 'haus' }],
}
