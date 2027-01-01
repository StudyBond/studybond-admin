import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/lib/api/auth";
import {
  clearAdminStepUp,
  getAdminStepUpToken,
  readAdminStepUp,
  subscribeToAdminStepUp,
  writeAdminStepUp,
  type StoredAdminStepUp,
} from "@/lib/auth/admin-step-up";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function makeStore(): Store {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

/** A tab has its own sessionStorage and events, and shares localStorage. */
function makeTab(shared: Store) {
  return Object.assign(new EventTarget(), {
    localStorage: shared,
    sessionStorage: makeStore(),
  });
}

function record(msFromNow: number): StoredAdminStepUp {
  return {
    purpose: "SUPERADMIN_SENSITIVE_ACTION",
    stepUpToken: "token",
    expiresAt: new Date(Date.now() + msFromNow).toISOString(),
  };
}

describe("admin step-up across tabs", () => {
  let first: ReturnType<typeof makeTab>;
  let second: ReturnType<typeof makeTab>;

  beforeEach(() => {
    const shared = makeStore();
    first = makeTab(shared);
    second = makeTab(shared);
    vi.stubGlobal("window", first);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("is seen by another tab, and locking there locks both", () => {
    writeAdminStepUp(record(60_000));

    vi.stubGlobal("window", second);
    expect(getAdminStepUpToken()).toBe("token");
    clearAdminStepUp();

    vi.stubGlobal("window", first);
    expect(readAdminStepUp()).toBeNull();
  });

  it("tells an open tab when another tab changes it", () => {
    const callback = vi.fn();
    const unsubscribe = subscribeToAdminStepUp(callback);
    first.dispatchEvent(new Event("storage"));
    expect(callback).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("ignores an expired verification", () => {
    writeAdminStepUp(record(-1));
    expect(readAdminStepUp()).toBeNull();
  });

  it.each([
    ["signing out", () => authApi.logout()],
    ["signing in", () => authApi.login({ email: "a@b.co", password: "x" } as never)],
  ])("is cleared by %s", async (_name, act) => {
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    writeAdminStepUp(record(60_000));
    await act();
    expect(readAdminStepUp()).toBeNull();
  });
});
