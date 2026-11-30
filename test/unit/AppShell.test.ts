import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { mount } from "@vue/test-utils";
import AppShell from "~/app/components/AppShell.vue";

const mountShell = () =>
  mount(AppShell, {
    slots: { default: '<main id="main">page</main>' },
    global: { stubs: { AppHeader: true, AppFooter: true } },
  });

/** Every .vue file under a folder, recursively. */
const vueFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return vueFiles(path);
    return name.endsWith(".vue") ? [path] : [];
  });

describe("AppShell", () => {
  it("starts with a skip link to the page's main content", () => {
    const wrapper = mountShell();
    const skip = wrapper.find('a[href="#main"]');

    expect(skip.exists()).toBe(true);
    expect(skip.text()).toBe("Skip to content");
    expect(wrapper.element.firstElementChild).toBe(skip.element);
  });

  it("has a main target the skip link can reach", () => {
    const wrapper = mountShell();

    expect(wrapper.find("main#main").exists()).toBe(true);
  });

  it("gives every page's main element the id the skip link targets", () => {
    const root = process.cwd();
    const mains = [
      ...vueFiles(join(root, "app/pages")),
      ...vueFiles(join(root, "app/components")),
    ].flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return [...source.matchAll(/<main\b[^>]*>/g)].map((m) => ({
        file: relative(root, file),
        tag: m[0],
      }));
    });

    expect(mains.length).toBeGreaterThan(0);
    for (const { file, tag } of mains) {
      expect(tag, file).toContain('id="main"');
    }
  });
});
