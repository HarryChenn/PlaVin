import { afterEach, expect, it, vi } from 'vitest';
const open = async (saved: string | null) => { vi.resetModules(); vi.stubGlobal('navigator', { language: 'zh-CN', languages: ['zh-CN'] }); vi.stubGlobal('localStorage', { getItem: (k: string) => k === 'vinyl-lang' ? saved : null, setItem: () => {} }); return (await import('../src/i18n')).getLang(); };
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
it('第一次打开是英文，浏览器是中文也一样；自己选过的照旧', async () => { expect(await open(null)).toBe('en'); expect(await open('zh')).toBe('zh'); expect(await open('en')).toBe('en'); });
