/// <reference types="vite/client" />
declare module 'pannellum';
interface Window {
  pannellum: {
    viewer: (
      el: HTMLElement,
      options: object,
    ) => { destroy: () => void; on: (event: string, fn: () => void) => void };
  };
}
