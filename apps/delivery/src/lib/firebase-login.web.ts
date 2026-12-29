// The browser version of this app is only for trying screens during
// development, and native Firebase doesn't exist there.
const unavailable = async (): Promise<never> => {
  throw new Error('Firebase login only works in the installed app');
};

export const sendFirebaseCode: (phone: string) => Promise<void> = unavailable;
export const confirmFirebaseCode: (phone: string, code: string) => Promise<string> = unavailable;
