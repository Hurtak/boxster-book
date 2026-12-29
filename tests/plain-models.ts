import type { BrowserContext, Page } from 'playwright-core';

/** Shows the 3D figures without a look: as plain models, which are ready sooner and draw the same picture every time. */
export const plainModels = (pages: BrowserContext | Page) =>
  pages.addInitScript(() =>
    new MutationObserver((_, observer) => {
      observer.disconnect();
      document.documentElement.dataset.figureLook = '';
    }).observe(document, { childList: true }),
  );
