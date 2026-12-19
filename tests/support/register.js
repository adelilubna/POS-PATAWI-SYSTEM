import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return nextResolve(
        new URL("../../node_modules/server-only/empty.js", import.meta.url).href,
        context,
      );
    }

    if (specifier.startsWith("@/")) {
      return nextResolve(
        new URL(`../../${specifier.slice(2)}.js`, import.meta.url).href,
        context,
      );
    }

    return nextResolve(specifier, context);
  },
});
