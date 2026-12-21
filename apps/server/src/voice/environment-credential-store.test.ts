import { afterEach, describe, expect, it } from 'vitest';
import { EnvironmentMcVoiceCredentialStore } from './types';

const original = {
  CLIPAI_TOKEN: process.env.CLIPAI_TOKEN,
  DEEPIX_TOKEN: process.env.DEEPIX_TOKEN,
};
afterEach(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('EnvironmentMcVoiceCredentialStore', () => {
  it('đọc env lúc khởi tạo và giữ set/clear trong bộ nhớ, không sửa env', async () => {
    process.env.CLIPAI_TOKEN = '  env-test-token  ';
    process.env.DEEPIX_TOKEN = 'fallback-token';
    const credentials = new EnvironmentMcVoiceCredentialStore();
    expect(await credentials.get()).toBe('env-test-token');

    await credentials.set(' dashboard-memory-token ');
    expect(await credentials.get()).toBe('dashboard-memory-token');
    expect(process.env.CLIPAI_TOKEN).toBe('  env-test-token  ');

    await credentials.clear();
    expect(await credentials.get()).toBeNull();
    expect(process.env.CLIPAI_TOKEN).toBe('  env-test-token  ');
  });

  it('ưu tiên CLIPAI_TOKEN, rồi dùng DEEPIX_TOKEN khi CLIPAI trống hoặc thiếu', async () => {
    process.env.CLIPAI_TOKEN = '  primary-token  ';
    process.env.DEEPIX_TOKEN = ' fallback-token ';
    expect(await new EnvironmentMcVoiceCredentialStore().get()).toBe('primary-token');

    process.env.CLIPAI_TOKEN = '   ';
    expect(await new EnvironmentMcVoiceCredentialStore().get()).toBe('fallback-token');

    delete process.env.CLIPAI_TOKEN;
    expect(await new EnvironmentMcVoiceCredentialStore().get()).toBe('fallback-token');
  });

  it('không khởi tạo token khi cả hai biến môi trường trống', async () => {
    delete process.env.CLIPAI_TOKEN;
    process.env.DEEPIX_TOKEN = '  ';
    const credentials = new EnvironmentMcVoiceCredentialStore();
    expect(await credentials.get()).toBeNull();
  });
});
