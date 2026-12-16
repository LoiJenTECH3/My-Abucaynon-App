import { describe, expect, it } from "vitest";

import { publicImageUrl } from "../src/lib/images";

describe("publicImageUrl", () => {
  it("resizes Unsplash demo photos and keeps ixid", () => {
    const url = publicImageUrl("https://images.unsplash.com/photo-1?ixid=abc&ixlib=rb-4.1.0", 400);
    expect(url).toBe("https://images.unsplash.com/photo-1?ixid=abc&ixlib=rb-4.1.0&w=400&q=70&auto=format");
  });

  it("builds ImageKit URLs from a path, or null without one", () => {
    process.env.IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/demo/";
    expect(publicImageUrl("/announcements/a.jpg")).toBe("https://ik.imagekit.io/demo/announcements/a.jpg?tr=w-800,q-70,f-auto");
    expect(publicImageUrl(null)).toBeNull();
  });
});
