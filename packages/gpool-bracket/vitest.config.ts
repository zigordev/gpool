import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'gpool-bracket',
    include: ['src/**/*.test.ts'],
  },
});
