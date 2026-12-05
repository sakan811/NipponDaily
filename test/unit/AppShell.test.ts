import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { mount } from "@vue/test-utils";
import AppShell from "~/app/components/AppShell.vue";

const mountShell = () =>
  mount(AppShell, {
    slots: { default: "page" },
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

  it("renders the one main element, so no page needs its own", () => {
    const root = process.cwd();
    const mains = [
      ...vueFiles(join(root, "app/pages")),
      ...vueFiles(join(root, "app/components")),
    ].filter((file) => /<main\b/.test(readFileSync(file, "utf8")));

    expect(mains.map((f) => relative(root, f))).toEqual([
      "app/components/AppShell.vue",
    ]);
  });
});
