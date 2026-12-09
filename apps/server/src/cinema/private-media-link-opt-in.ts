export type PrivateMediaLinkEnvironment = Readonly<Record<string, string | undefined>>;

export function shouldAllowPrivateMediaLinks(env: PrivateMediaLinkEnvironment): boolean {
  return env.QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS === '1' && Boolean(env.QUIZ_E2E_RUN_ID);
}
