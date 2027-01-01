export const cup = {
  quarter_finals: ['25 1A 2B', '26 1C 2D', '27 1B 2A', '28 1D 2C'],
  semi_finals: ['29 W25 W27', '30 W26 W28'],
  third_place: ['31 L29 L30'],
  final: ['32 W29 W30'],
};

export const continental = {
  round_of_16: [
    ...['37 1A 2C', '38 2A 2B', '39 1B 3ADEF', '40 1C 3DEF'],
    ...['41 1F 3ABC', '42 2D 2E', '43 1E 3ABCD', '44 1D 2F'],
  ],
  quarter_finals: ['45 W39 W37', '46 W41 W42', '47 W43 W44', '48 W40 W38'],
  semi_finals: ['49 W45 W46', '50 W47 W48'],
  final: ['51 W49 W50'],
};

export const world = {
  round_of_32: [
    ...['73 2A 2B', '74 1E 3ABCDF', '75 1F 2C', '76 1C 2F', '77 1I 3CDFGH', '78 2E 2I'],
    ...['79 1A 3CEFHI', '80 1L 3EHIJK', '81 1D 3BEFIJ', '82 1G 3AEHIJ', '83 2K 2L', '84 1H 2J'],
    ...['85 1B 3EFGIJ', '86 1J 2H', '87 1K 3DEIJL', '88 2D 2G'],
  ],
  round_of_16: [
    ...['89 W74 W77', '90 W73 W75', '91 W76 W78', '92 W79 W80'],
    ...['93 W83 W84', '94 W81 W82', '95 W86 W88', '96 W85 W87'],
  ],
  quarter_finals: ['97 W89 W90', '98 W93 W94', '99 W91 W92', '100 W95 W96'],
  semi_finals: ['101 W97 W98', '102 W99 W100'],
  third_place: ['103 L101 L102'],
  final: ['104 W101 W102'],
};
