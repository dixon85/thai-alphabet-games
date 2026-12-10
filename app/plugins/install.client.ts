// Catches the install prompt as soon as the app starts (composables/useInstall.ts): Chrome fires it once, maybe
// before the home page has mounted.
export default defineNuxtPlugin(() => {
  listenForInstall()
})
