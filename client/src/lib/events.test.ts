import { describe, expect, it } from "vitest";
import { getFeaturedEvents } from "./events";

describe("getFeaturedEvents", () => {
  it("returns the most recent events for the homepage preview", () => {
    const events = [
      { id: "1", title: "Oldest" },
      { id: "2", title: "Middle" },
      { id: "3", title: "Newest 1" },
      { id: "4", title: "Newest 2" },
      { id: "5", title: "Newest 3" },
    ];

    expect(getFeaturedEvents(events, 3)).toEqual([
      { id: "3", title: "Newest 1" },
      { id: "4", title: "Newest 2" },
      { id: "5", title: "Newest 3" },
    ]);
  });

  it("keeps the full list when there are fewer events than the preview limit", () => {
    const events = [{ id: "1", title: "Only one" }];
    expect(getFeaturedEvents(events, 3)).toEqual(events);
  });

  it("does not publish empty sample events", () => {
    const sample = {
      id: "sample",
      title: "Tadbir 01",
      date: "Sana keyin kiritiladi",
      description: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Tadbir haqidagi ma’lumotni keyin kiriting.",
      imageUrl: "",
      imageUrls: [],
    };
    const real = { ...sample, id: "real", title: "Kitobxonlik haftaligi" };

    expect(getFeaturedEvents([sample, real])).toEqual([real]);
    expect(getFeaturedEvents([sample])).toEqual([]);
    expect(getFeaturedEvents([{ ...sample, description: "Tadbir tafsilotlari tez orada kiritiladi." }])).toEqual([]);
  });

  it("returns no featured events for a non-positive limit", () => {
    const events = [{ id: "1", title: "Event" }];

    expect(getFeaturedEvents(events, 0)).toEqual([]);
    expect(getFeaturedEvents(events, -1)).toEqual([]);
  });
});
