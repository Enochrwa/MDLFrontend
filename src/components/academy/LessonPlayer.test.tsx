import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LessonPlayer } from "./LessonPlayer";

const video = (url: string) =>
  ({
    provider: "upload",
    url,
    contentType: "video/mp4",
    durationSec: 600,
    expiresAt: "2027-01-01T00:00:00Z",
  }) as const;

/** jsdom has no media engine, so the parts the player reads are set by hand. */
function media(el: HTMLVideoElement) {
  const state = { currentTime: 0, paused: true, readyState: 1 };
  Object.defineProperties(el, {
    currentTime: { get: () => state.currentTime, set: (v: number) => (state.currentTime = v) },
    paused: { get: () => state.paused },
    duration: { get: () => 600 },
    readyState: { get: () => state.readyState },
  });
  return state;
}

afterEach(cleanup);

describe("LessonPlayer resume (U2)", () => {
  const setup = (startAt?: number) => {
    const onPosition = vi.fn();
    const view = render(
      <LessonPlayer video={video("a.mp4")} title="T" startAt={startAt} onPosition={onPosition} />,
    );
    const el = view.container.querySelector("video")!;
    const state = media(el);
    fireEvent.loadedMetadata(el);
    const play = (to: number) => {
      state.paused = false;
      fireEvent.play(el);
      state.currentTime = to;
      fireEvent.timeUpdate(el);
    };
    return { ...view, el, state, play, onPosition };
  };

  it("seeks to the saved place", () => {
    expect(setup(120).state.currentTime).toBe(120);
  });

  it("still restores the place when play is pressed before the length is known", () => {
    const onPosition = vi.fn();
    const view = render(
      <LessonPlayer video={video("a.mp4")} title="T" startAt={300} onPosition={onPosition} />,
    );
    const el = view.container.querySelector("video")!;
    const state = media(el);
    state.readyState = 0;
    state.paused = false;
    fireEvent.play(el);
    fireEvent.timeUpdate(el);
    fireEvent.pause(el);
    expect(onPosition).not.toHaveBeenCalled();
    state.readyState = 1;
    fireEvent.loadedMetadata(el);
    expect(state.currentTime).toBe(300);
  });

  it("writes nothing for a video that was only opened", () => {
    const { onPosition, unmount } = setup(120);
    window.dispatchEvent(new Event("pagehide"));
    unmount();
    expect(onPosition).not.toHaveBeenCalled();
  });

  it("saves every 15 seconds, on pause, and on leaving the page", () => {
    const { play, el, state, onPosition } = setup();
    play(14);
    expect(onPosition).not.toHaveBeenCalled();
    play(16);
    expect(onPosition).toHaveBeenLastCalledWith(16, false);
    state.currentTime = 20;
    state.paused = true;
    fireEvent.pause(el);
    expect(onPosition).toHaveBeenLastCalledWith(20, false);
    state.currentTime = 22;
    window.dispatchEvent(new Event("pagehide"));
    expect(onPosition).toHaveBeenLastCalledWith(22, true);
  });

  it("saves when the learner moves to another page inside the site", () => {
    const { play, state, onPosition, unmount } = setup();
    play(5);
    state.currentTime = 9;
    unmount();
    expect(onPosition).toHaveBeenLastCalledWith(9, false);
  });

  it("keeps playing the first link when the lesson is reloaded with a new one", () => {
    const { rerender, container } = setup();
    rerender(<LessonPlayer video={video("b.mp4")} title="T" />);
    expect(container.querySelector("source")?.getAttribute("src")).toBe("a.mp4");
  });
});
