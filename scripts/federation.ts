// Libraries every app must share a single copy of.
export const shared = {
  react: { singleton: true },
  "react-dom": { singleton: true },
};

// Seconds without progress before the plugin gives up and builds with parts possibly
// missing. Its default of 10 is reached on a busy machine.
export const moduleParseIdleTimeout = 120;
