// Lets the tests load the app's own files. Next.js finds "./menu", "@/lib/menu"
// and "next/cache" without an extension, and Node.js doesn't.
import { registerHooks } from "node:module";

const src = new URL("../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/cache") return next("next/cache.js", context);
    if (specifier.startsWith("@/"))
      return next(new URL(`${specifier.slice(2)}.ts`, src).href, context);
    try {
      return next(specifier, context);
    } catch (error) {
      if (error.code !== "ERR_MODULE_NOT_FOUND" || !specifier.startsWith(".")) throw error;
      return next(`${specifier}.ts`, context);
    }
  },
});
