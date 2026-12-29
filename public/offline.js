/*
 * The offline reader. Plain script on purpose: it must work with no connection and nothing else loaded.
 * It reads what src/lib/offline.ts saved. All text is written with textContent, never as markup.
 */
(() => {
  "use strict";
  const DB = "mdl-offline";
  const FLAG = "mdl.offline";
  const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
  const app = document.getElementById("app");
  // Never inside someone else's frame.
  if (window.top !== window) return;

  const el = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  const button = (text, onClick) => {
    const b = el("button", text, { type: "button" });
    b.addEventListener("click", onClick);
    return b;
  };
  const wait = (request) =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

  async function withStore(name, mode, work) {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("lessons", { keyPath: "key" });
      request.result.createObjectStore("queue", { keyPath: "key" });
    };
    const db = await wait(request);
    try {
      const tx = db.transaction(name, mode);
      const finished = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
      const result = await wait(work(tx.objectStore(name)));
      await finished;
      return result;
    } finally {
      db.close();
    }
  }

  async function lessons() {
    if (localStorage.getItem(FLAG) === null) return [];
    const all = await withStore("lessons", "readonly", (s) => s.getAll());
    const fresh = [];
    for (const l of all) {
      if (Date.now() - l.checkedAt > MAX_AGE_MS)
        await withStore("lessons", "readwrite", (s) => s.delete(l.key));
      else fresh.push(l);
    }
    return fresh.sort((a, b) => a.key.localeCompare(b.key));
  }

  function block(b) {
    if (b.type === "heading") return el("h2", b.text);
    if (b.type === "paragraph") return el("p", b.text);
    if (b.type === "note") return el("aside", b.text);
    if (b.type === "code") {
      const pre = el("pre", undefined, { tabindex: "0" });
      pre.append(el("code", b.text));
      return pre;
    }
    const list = el(b.ordered ? "ol" : "ul");
    for (const item of b.items) list.append(el("li", item));
    return list;
  }

  function show(...nodes) {
    app.replaceChildren(...nodes);
    const heading = app.querySelector("h1");
    heading.setAttribute("tabindex", "-1");
    heading.focus();
  }

  function read(l) {
    const nodes = [
      button("All saved lessons", () => void list()),
      el("p", l.courseTitle, { class: "muted" }),
      el("h1", l.title),
      el("p", l.summary, { class: "muted" }),
      ...l.body.map(block),
    ];
    if (l.transcript.length > 0)
      nodes.push(el("h2", "Transcript"), ...l.transcript.map((p) => el("p", p)));
    const status = el("p", l.done ? "Completed." : "", { role: "status" });
    if (!l.done) {
      const mark = button("Mark as complete", async () => {
        await withStore("queue", "readwrite", (s) =>
          s.put({ key: l.key, owner: l.owner, course: l.course, lesson: l.lesson }),
        );
        l.done = true;
        await withStore("lessons", "readwrite", (s) => s.put(l));
        mark.remove();
        status.textContent =
          "Marked. It is sent when you open the site online, signed in to the same account.";
      });
      nodes.push(mark);
    }
    nodes.push(
      button("Remove from this device", async () => {
        await withStore("lessons", "readwrite", (s) => s.delete(l.key));
        await list();
      }),
      status,
    );
    show(...nodes);
  }

  async function list() {
    const saved = await lessons();
    const nodes = [el("h1", "Saved lessons")];
    if (saved.length === 0) {
      nodes.push(
        el(
          "p",
          "Nothing is saved on this device. When you are online, open a lesson and choose “Save for offline”.",
        ),
      );
    } else {
      const items = el("ul", undefined, { class: "lessons" });
      for (const l of saved) {
        const item = el("li");
        item.append(
          button(l.title, () => read(l)),
          el("span", `${l.courseTitle}${l.done ? " · completed" : ""}`, { class: "muted" }),
        );
        items.append(item);
      }
      nodes.push(items);
    }
    const home = el("p");
    home.append(el("a", "Try the website again", { href: "/" }));
    nodes.push(home);
    show(...nodes);
  }

  async function start() {
    const saved = await lessons();
    // Reached because a lesson page would not load: open that lesson if it is saved.
    const match = /^\/courses\/([a-z0-9-]+)\/learn\/([a-z0-9-]+)$/.exec(location.pathname);
    const wanted = match && saved.find((l) => l.key === `${match[1]}/${match[2]}`);
    if (wanted) read(wanted);
    else await list();
  }

  start().catch(() => {
    show(el("h1", "Saved lessons"), el("p", "This browser will not open its storage."));
  });
})();
