import { isMilestone } from "@birthday/dates";
import type { Budget, GiftIdea, GiftRequest, Relationship } from "@birthday/shared";

interface Category {
  /** Lower-case fragments looked for inside an interest tag. */
  keywords: readonly string[];
  ideas: Record<Budget, string>;
}

const CATEGORIES: readonly Category[] = [
  {
    keywords: ["read", "book", "novel", "poetry", "literature"],
    ideas: {
      small: "A paperback by an author they have not tried, with a note inside the cover",
      medium: "A hardback edition of a favourite book and a reading light",
      generous: "A year's subscription to a book club that posts a new title each month",
    },
  },
  {
    keywords: ["cook", "bak", "food", "cuisine", "chef"],
    ideas: {
      small: "A set of spices or a jar of good vanilla for their next recipe",
      medium: "A solid cookbook on a cuisine they want to learn",
      generous: "A cooking class for two",
    },
  },
  {
    keywords: ["music", "guitar", "piano", "sing", "vinyl", "concert", "jazz"],
    ideas: {
      small: "A handwritten playlist with a line on why each song is there",
      medium: "A record or songbook by an artist they love",
      generous: "Tickets to a concert, with you as company",
    },
  },
  {
    keywords: ["garden", "plant", "flower", "bonsai"],
    ideas: {
      small: "Seeds for the coming season and a pair of plant labels",
      medium: "A good pair of secateurs or a handsome pot",
      generous: "A young fruit tree or a raised planter",
    },
  },
  {
    keywords: ["travel", "trip", "hik", "camp", "trek", "mountain", "outdoor"],
    ideas: {
      small: "A pocket notebook for trip notes",
      medium: "A daypack or a set of packing organisers",
      generous: "A weekend away, planned around a walk they have talked about",
    },
  },
  {
    keywords: [
      "run",
      "yoga",
      "gym",
      "fitness",
      "cycl",
      "swim",
      "football",
      "cricket",
      "tennis",
      "sport",
      "climb",
    ],
    ideas: {
      small: "A pair of good sports socks or a water bottle",
      medium: "A session with a coach, or a piece of kit they keep putting off buying",
      generous: "Entry to an event they would train for, and you at the finish line",
    },
  },
  {
    keywords: ["art", "paint", "draw", "sketch", "craft", "knit", "sew", "pottery", "ceramic"],
    ideas: {
      small: "A sketchbook and two good pencils",
      medium: "A set of quality paints, yarn or tools for their craft",
      generous: "A short course or workshop with a local maker",
    },
  },
  {
    keywords: ["game", "gaming", "tech", "coding", "program", "computer", "gadget", "chess", "puzzle"],
    ideas: {
      small: "A puzzle or a small board game for two",
      medium: "An accessory for their setup, such as a stand or a good cable kit",
      generous: "The game or gadget on their wish list",
    },
  },
  {
    keywords: ["coffee", "tea", "chai", "wine", "chocolate"],
    ideas: {
      small: "A bag of beans, loose-leaf tea or chocolate from a small producer",
      medium: "A tasting set with three or four varieties",
      generous: "A tasting evening or a subscription that sends something new each month",
    },
  },
  {
    keywords: ["photo", "camera", "film", "movie", "cinema"],
    ideas: {
      small: "A printed and framed photo of a day you shared",
      medium: "A photo book of the past year",
      generous: "A photography walk or a cinema membership",
    },
  },
  {
    keywords: ["dog", "cat", "pet", "animal", "bird"],
    ideas: {
      small: "A treat or toy for their pet, addressed to the pet",
      medium: "A custom portrait of their animal",
      generous: "A day out that their pet can join",
    },
  },
];

const BY_RELATIONSHIP: Record<Relationship, Record<Budget, string>> = {
  family: {
    small: "A framed family photo with the date written on the back",
    medium: "A photo book of family moments",
    generous: "A family meal out, booked and paid for",
  },
  friend: {
    small: "A handwritten card with a favourite shared memory",
    medium: "Dinner at the place you keep meaning to try together",
    generous: "A day trip for the two of you",
  },
  colleague: {
    small: "A good notebook and pen",
    medium: "A desk plant in a decent pot",
    generous: "A gift card from the team, with a signed card",
  },
  other: {
    small: "A handwritten card",
    medium: "A box of good chocolates",
    generous: "A bouquet delivered on the day",
  },
};

const EXTRAS: Record<Budget, readonly string[]> = {
  small: ["A handwritten letter about the past year", "Their favourite snack, wrapped properly"],
  medium: ["Flowers delivered in the morning", "A voucher for a favourite cafe"],
  generous: ["An experience day of their choosing", "A weekend breakfast hamper"],
};

/**
 * Gift ideas from a fixed table: one per interest that matches a category, then ideas that suit the
 * relationship, all in the requested price range. No amounts and no shops, because this code cannot
 * know either. Returns at most five.
 */
export function ruleGiftIdeas(request: GiftRequest): GiftIdea[] {
  const { budget } = request;
  const ideas: GiftIdea[] = [];
  const add = (title: string, reason: string) => {
    if (ideas.length < 5 && !ideas.some((idea) => idea.title === title)) {
      ideas.push({ title, reason, priceRange: budget });
    }
  };

  for (const interest of request.interests) {
    const tag = interest.toLowerCase();
    const category = CATEGORIES.find((entry) => entry.keywords.some((keyword) => tag.includes(keyword)));
    if (category) add(category.ideas[budget], `Because of their interest in ${interest}.`);
  }

  if (request.turning !== undefined && isMilestone(request.turning)) {
    add(
      `A keepsake that marks ${request.turning}: a memory jar with one note per year`,
      `Turning ${request.turning} is a milestone, and this one is about the years, not the price.`,
    );
  }

  const relation = request.relationship === "other" ? "someone you know" : `a ${request.relationship}`;
  add(BY_RELATIONSHIP[request.relationship][budget], `A safe choice for ${relation}.`);
  for (const extra of EXTRAS[budget]) add(extra, "Works whatever their interests are.");

  return ideas;
}
