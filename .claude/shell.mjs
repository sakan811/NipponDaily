/**
 * Reads a shell command as the simple commands it runs, so the guard judges
 * what runs and not what a text mentions. It never throws and never expands: a
 * variable stays as it is written, and what a script or a heredoc does inside
 * is not seen.
 */

/** The index just past the `)` that closes what opens before `from`. */
function closing(text, from) {
  let depth = 1;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === "'" || c === '"') {
      const end = quoted(text, i);
      i = end - 1;
    } else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i + 1;
  }
  return text.length + 1;
}

/** The index just past the quote that closes the one at `at`. */
function quoted(text, at) {
  const mark = text[at];
  for (let i = at + 1; i < text.length; i++) {
    if (mark === '"' && text[i] === "\\") i++;
    else if (mark === '"' && text.startsWith("$(", i))
      i = closing(text, i + 2) - 1;
    else if (text[i] === mark) return i + 1;
  }
  return text.length + 1;
}

/** Every simple command in a text, also inside `$(…)` and `(…)`: its words,
 *  and the files it is redirected into. */
export function simpleCommands(source) {
  // What a heredoc holds is text, not commands.
  const text = source.replace(
    /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\2(?=\n|$)/g,
    "$3",
  );
  const found = [];
  let words = [];
  let files = [];
  let word = null;
  let into = null; // the list a redirection's file goes to
  const add = (part) => (word = (word ?? "") + part);
  const endWord = () => {
    if (word === null) return;
    (into ?? words).push(word);
    word = into = null;
  };
  const endCommand = () => {
    endWord();
    into = null;
    if (words.length || files.length) found.push({ words, files });
    words = [];
    files = [];
  };
  const inner = (from, end) => {
    found.push(...simpleCommands(text.slice(from, end - 1)));
    add("$()");
  };

  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === "\\") {
      if (text[i + 1] !== "\n") add(text[i + 1] ?? "");
      i += 2;
    } else if (c === "'") {
      const end = quoted(text, i);
      add(text.slice(i + 1, end - 1));
      i = end;
    } else if (c === '"') {
      const end = quoted(text, i);
      const body = text.slice(i + 1, end - 1);
      for (let j = 0; j < body.length; j++) {
        if (body[j] === "\\") j++;
        else if (body.startsWith("$(", j)) {
          const past = closing(body, j + 2);
          found.push(...simpleCommands(body.slice(j + 2, past - 1)));
          j = past - 1;
        }
      }
      add(body.replace(/\\(["\\$`])/g, "$1"));
      i = end;
    } else if (/^[$<>]\(/.test(text.slice(i, i + 2))) {
      const end = closing(text, i + 2);
      inner(i + 2, end);
      i = end;
    } else if (c === "`") {
      const at = text.indexOf("`", i + 1);
      const end = at < 0 ? text.length + 1 : at + 1;
      inner(i + 1, end);
      i = end;
    } else if (c === "#" && word === null) {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === "&" && text[i + 1] === ">") {
      i++;
    } else if (c === ">" || c === "<") {
      if (/^\d+$/.test(word ?? "")) word = null;
      endWord();
      while (/[<>|]/.test(text[i] ?? "")) i++;
      const copy = /^&(?:\d+-?|-)/.exec(text.slice(i));
      if (copy) i += copy[0].length;
      else {
        if (text[i] === "&") i++;
        into = c === ">" ? files : [];
      }
    } else if (/[;&|()\n]/.test(c)) {
      endCommand();
      i++;
    } else if (/\s/.test(c)) {
      endWord();
      i++;
    } else {
      add(c);
      i++;
    }
  }
  endCommand();
  return found;
}

const KEYWORDS = /^(?:if|then|elif|else|do|while|until|time|!|\{)$/;
/** Programs that run the command after them, with their options that take a
 *  value of their own. */
const WRAPPERS = {
  sudo: ["-u", "-g"],
  env: ["-u", "-C"],
  nohup: [],
  command: [],
  exec: ["-a"],
  nice: ["-n"],
  setsid: [],
  stdbuf: ["-i", "-o", "-e"],
  xargs: ["-n", "-P", "-I", "-L", "-d", "-s"],
  timeout: ["-k", "-s"],
  "systemd-run": ["-p", "-u"],
  caffeinate: ["-t", "-w"],
  corepack: [],
  "heavy.mjs": ["--cap", "--time"],
};

/** The program a simple command really starts, its arguments, and whether
 *  `heavy.mjs` starts it. */
function unwrapped(words) {
  let rest = [...words];
  let capped = false;
  for (;;) {
    while (rest.length && (KEYWORDS.test(rest[0]) || /^\w+=/.test(rest[0])))
      rest.shift();
    // `node …/heavy.mjs` is a wrapper that needs `node` to start it.
    if (/(?:^|\/)node$/.test(rest[0]) && /\bheavy\.mjs$/.test(rest[1] ?? ""))
      rest.shift();
    const name = rest[0]?.split("/").pop() ?? "";
    if (name === "heavy.mjs") capped = true;
    if (!Object.hasOwn(WRAPPERS, name))
      return { name, args: rest.slice(1), capped };
    rest.shift();
    // `command -v npm` asks where a program is; it does not run it.
    if (name === "command" && /^-[vV]$/.test(rest[0] ?? ""))
      return { name, args: rest, capped };
    while (rest[0]?.startsWith("-"))
      if (WRAPPERS[name].includes(rest.shift())) rest.shift();
    if (name === "timeout") rest.shift();
  }
}

/** What `find … -exec` runs, on the folders it searches in place of `{}`. */
function found(args, from, capped) {
  const end = args.findIndex((a, i) => i >= from && /^[;+]$/.test(a));
  const { name, args: own } = unwrapped(
    args.slice(from, end < 0 ? undefined : end),
  );
  const roots = searched(args);
  const filled = own.flatMap((a) => (a === "{}" ? roots : [a]));
  return [{ name, args: filled, files: [], ...(capped && { capped }) }];
}

/** The folders a `find` starts from. */
export const searched = (args) => {
  const first = args.findIndex((a) => /^[-(!]/.test(a));
  const roots = first < 0 ? args : args.slice(0, first);
  return roots.length ? roots : ["."];
};

/** Every program a command line starts, in order: `{ name, args, files }`, and
 *  `capped` when `heavy.mjs` runs it. */
export function programs(text, depth = 0, within = false) {
  return simpleCommands(text).flatMap(({ words, files }) => {
    const { name, args, ...how } = unwrapped(words);
    const capped = within || how.capped;
    const script = /^(?:ba|da|z)?sh$/.test(name)
      ? args[args.findIndex((a) => /^-\w*c$/.test(a)) + 1 || args.length]
      : name === "eval"
        ? args.join(" ")
        : undefined;
    const own = { name, args, files, ...(capped && { capped }) };
    const inside = script ? programs(script, depth + 1, capped) : [];
    if (name === "find") {
      const from = args.findIndex((a) => /^-(?:exec|ok)(?:dir)?$/.test(a)) + 1;
      if (from) inside.push(...found(args, from, capped));
    }
    return depth < 5 ? [own, ...inside] : [own];
  });
}
