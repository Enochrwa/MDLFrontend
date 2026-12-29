import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { nav, navGroups } from "./content";
import { MESSAGES } from "./i18n";
import { NAV_KEY } from "./locale-context";
import { hasUnsavedChanges, useUnsavedChanges } from "./unsaved";
import { useUrlFilters } from "./url-filters";

afterEach(cleanup);

/** A two-page site in memory, with `Page` at /a. */
function site(Page: () => React.ReactNode, start = "/a") {
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "/a", component: Page }),
      createRoute({ getParentRoute: () => root, path: "/b", component: () => <p>Page B</p> }),
    ]),
    history: createMemoryHistory({ initialEntries: [start] }),
  });
  render(<RouterProvider router={router as never} />);
  return router;
}

describe("S4: warning before edits are lost", () => {
  it("counts each editor, and forgets it when it is clean or gone", () => {
    const one = renderHook((dirty: boolean) => useUnsavedChanges(dirty), { initialProps: true });
    const two = renderHook(() => useUnsavedChanges(true));
    two.unmount();
    expect(hasUnsavedChanges()).toBe(true);
    one.rerender(false);
    expect(hasUnsavedChanges()).toBe(false);
  });

  function Editor() {
    const [text, setText] = useState("");
    useUnsavedChanges(text !== "");
    return (
      <>
        <UnsavedGuard />
        <input aria-label="Draft" value={text} onChange={(e) => setText(e.target.value)} />
      </>
    );
  }

  it("asks in the page before leaving with edits, and stays or goes as told", async () => {
    const router = site(Editor);
    fireEvent.change(await screen.findByLabelText("Draft"), { target: { value: "words" } });
    act(() => void router.navigate({ to: "/b" as "/" }));
    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(router.state.location.pathname).toBe("/a");
    expect(screen.getByLabelText<HTMLInputElement>("Draft").value).toBe("words");

    act(() => void router.navigate({ to: "/b" as "/" }));
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await screen.findByText("Page B");
  });

  it("lets a clean page go without asking", async () => {
    const router = site(Editor);
    await screen.findByLabelText("Draft");
    await act(() => router.navigate({ to: "/b" as "/" }));
    await screen.findByText("Page B");
  });
});

describe("S3: filters in the address", () => {
  function List() {
    const { get, set, page, setPage } = useUrlFilters();
    return (
      <>
        <output>{`${get("q")}|${get("status", ["valid"])}|${String(page)}`}</output>
        <button onClick={() => setPage(3)}>page</button>
        <button onClick={() => set({ q: "123" })}>search</button>
        <button onClick={() => set({ q: "" })}>clear</button>
      </>
    );
  }

  it("reads the address, drops unknown values and returns to page one on a new search", async () => {
    const router = site(List, "/a?status=nonsense&page=-4&q=true");
    expect((await screen.findByRole("status")).textContent).toBe("true||1"); // not dropped
    const click = async (name: string, shows: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
      await waitFor(() => expect(screen.getByRole("status").textContent).toBe(shows));
    };
    await click("page", "true||3");
    await click("search", "123||1");
    expect(router.state.location.search).toMatchObject({ q: "123" });
    await click("clear", "||1");
    expect(router.state.location.search).not.toHaveProperty("q");
  });
});

describe("S5: grouped navigation", () => {
  const grouped = navGroups.flatMap(([, , items]) => items.map(([to]) => to));

  it("keeps every former header page, adds Guides, and translates every label", () => {
    expect([...grouped].sort()).toEqual([...nav.map((n) => n.to), "/guides"].sort());
    for (const key of [...grouped, ...navGroups.map(([id]) => id)]) {
      const message = NAV_KEY[key];
      expect(message && MESSAGES.rw[message], key).toBeTruthy();
    }
  });
});
