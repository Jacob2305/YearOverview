// The Year Overview shown at the very end (after the final scoreboard):
// a scrollable recap on phones and a click-through slideshow on the host.
// One section per round in trail order, plus an intro and an outro slide.
//
// Photos: put them in public/private-photos/overview/ (git-ignored), named
// like the paths below (e.g. public/private-photos/overview/hike.jpg).
// A missing photo shows a "📷 Photo coming soon" card instead.
// Never invent facts here. Captions are optional (owner: no captions for now).

export interface OverviewEntry {
  photo: string;   // path under public/, e.g. '/private-photos/overview/hike.jpg'
  caption?: string; // optional words under the pictures (none = no caption)
  // Event pictures (public/private-photos/events/, git-ignored), named by
  // letter + number: t = tang yuan, y = YWC, ss = senior sendoff,
  // s = SYC (Toronto), b = beach, v = volunteer, h = hike, f = friendsgiving, sa = secret angel, p = new goer (Phillip).
  // Picture 1 is the stop's display picture (`photo`, also shown in the
  // stop's pop-up on the trail). The overview shows `gallery` in order:
  // 2, 3, 4, ... and picture 1 last.
  gallery?: string[];
  // Optional crop focus for this stop's cropped pictures (the trail pop-up,
  // host team cards, the host's photo strip): a CSS object-position, e.g.
  // 'center 10%' shows more of the top. Missing = `overviewConfig.focus`.
  focus?: string;
}

const photo = (id: string) => `/private-photos/overview/${id}.jpg`;
const ev = (file: string) => `/private-photos/events/${file}`;

export const overviewConfig = {
  intro: {
    title: '2026: Year in Review',
    photo: photo('intro'),
  } as { title: string; photo: string; caption?: string },
  rounds: {
    'tang-yuan': { photo: ev('t1.jpeg'), gallery: [ev('t2.jpg'), ev('t3.jpg'), ev('t4.jpg'), ev('t5.jpg'), ev('t1.jpeg')] },
    'ywc': { photo: ev('y1.jpg'), gallery: [ev('y2.jpg'), ev('y3.jpg'), ev('y4.jpg'), ev('y5.jpg'), ev('y6.jpg'), ev('y1.jpg')] },
    'baby-photos': { photo: photo('baby-photos') },
    'senior-sendoff': { photo: ev('ss1.jpg'), caption: "@ Ezra & Helen's", gallery: [ev('ss2.jpg'), ev('ss3.jpg'), ev('ss4.jpg'), ev('ss5.jpg'), ev('ss1.jpg')] },
    'toronto': { photo: ev('s1.jpg'), gallery: [ev('s2.jpg'), ev('s3.jpg'), ev('s4.jpg'), ev('s5.png'), ev('s1.jpg')] },
    'beach-day': { photo: ev('b1.jpg'), gallery: [ev('b2.jpg'), ev('b3.jpg'), ev('b4.jpg'), ev('b1.jpg')] },
    'volunteer-day': { photo: ev('v1.jpg'), gallery: [ev('v2.jpg'), ev('v3.jpg'), ev('v4.jpg'), ev('v5.jpg'), ev('v1.jpg')] },
    'hike': { photo: ev('h1.jpg'), gallery: [ev('h2.jpg'), ev('h3.jpg'), ev('h4.jpg'), ev('h5.jpg'), ev('h1.jpg')] },
    'av-setup': { photo: photo('av-setup') },
    'bible-krillion': { photo: ev('f1.jpg'), caption: "@ Keith & Angel's", gallery: [ev('f2.jpg'), ev('f3.jpg'), ev('f4.jpg'), ev('f5.jpg'), ev('f1.jpg')] },
    'new-faces': { photo: photo('new-faces') },
    'babies': { photo: photo('babies') },
    'newcomers': { photo: photo('newcomers') },
    'new-goer': { photo: ev('p1.jpg'), focus: 'center 15%', gallery: [ev('p2.jpg'), ev('p3.jpg'), ev('p4.jpg'), ev('p1.jpg')] },
    'secret-angel': { photo: ev('sa1.jpg'), gallery: [ev('sa2.jpg'), ev('sa3.jpg'), ev('sa1.jpg')] },
  } as Record<string, OverviewEntry>,
  outro: {
    title: 'TODO: closing title',
    photo: photo('outro'),
  } as { title: string; photo: string; caption?: string },
  // Default crop focus for cropped pictures: a bit above the middle, so faces show.
  focus: 'center 25%',
  // Host slideshow: time per slide with "Auto" on.
  autoMs: 8000,
};
