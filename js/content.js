/* ==========================================================================
   elena yang — site content
   js/cards.js turns this data into individual helix cards (and the overlay
   that opens when a card is clicked). Edit here, not in index.html.

   PROJECT shape:
   {
     id: 'unique-slug',            // card id becomes "project-<id>"
     title: 'shown on the card',
     year: '2026',
     teaser: 'one-line hook on the card',
     preview: 'short paragraph on the card (clamped to a couple of lines)',
     sections: [                   // full write-up shown in the overlay
       { heading: 'the problem', html: '<p>...</p><ul><li>...</li></ul>' },
     ],
     links: [                      // optional links shown at the end of the overlay
       { label: 'demo', href: 'https://...' },
     ],
   }
   ========================================================================== */

window.siteContent = {
  projects: [
    {
      id: 'sidequest',
      title: 'sidequest',
      year: '2026',
      teaser: 'nonprofit magazine specifically for teens & students',
      preview:
        'a hub for canadian youth: internships, scholarships, networking, and a magazine written by students.',
      sections: [
        {
          heading: 'the problem',
          html:
            '<p>there are a LOT of opportunities out there for motivated students, but somehow only a select fraction of teens have access. in the US, there are numerous media outlets that keep track of and post about internships, scholarships, and more, while canadians seem to have...nothing</p>',
        },
        {
          heading: 'the solution',
          html:
            '<p>a hub dedicated specifically for the youth of canada, complete with networking opportunities and chances to express their own opinions. available in the form of magazine, or online network</p>',
        },
        {
          heading: 'progress',
          html:
            '<ul><li>07/30/2026 - assembled full executive team</li><li>08/01/2026 - first full executive meeting</li></ul>',
        },
        {
          heading: 'what i&rsquo;m learning',
          html:
            '<p>running nonprofits are a lot of work, from organizing meetings to making sure 20 something executives all get along...</p>',
        },
      ],
      links: [],
    },
    {
      id: 'inkless',
      title: 'inkless (hack the valley 11)',
      year: '2026',
      teaser: 'write on anything :))',
      preview:
        'a computer-vision drawing app that tracks a green LED to save what you write on any surface to a doc.',
      sections: [
        {
          heading: 'the problem',
          html:
            '<p>i&#x27;ve always wanted a drawing tablet, but they&#x27;re expensive. so my team and i came up with inkless, a computer vision-based drawing app that tracks a green LED to track your hand movements in order to save your writing on any surface to a doc, which you can export to your google drive.</p>',
        },
        { heading: 'stack', html: '<p>python, yolov8, html/css/js</p>' },
        {
          heading: 'progress',
          html:
            '<ul><li>10/16/2026 - environment setup done</li><li>10/17/2026 - ui designed, stack decided</li><li>10/18/2026 - yolov8 model trained, testing and debugging</li><li>10/18/2026 - final touches, devpost submission</li></ul>',
        },
      ],
      links: [
        { label: 'demo', href: 'https://i-want-a-drawing-tablet-but-im-brok-two.vercel.app/' },
        { label: 'devpost', href: 'https://devpost.com/software/inkless-9fauve' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/i-want-a-drawing-tablet-but-im-broke' },
      ],
    },
    {
      id: 'daydream-village',
      title: 'daydream village (sunbeam toronto)',
      year: '2026',
      teaser: 'collaborate with others to create the perfect little town',
      preview:
        'a collaborative little town built in one day for sunbeam toronto\u2019s \u201cperfect day\u201d theme.',
      sections: [
        {
          heading: 'theme and idea',
          html:
            '<p>the theme was &#x27;perfect day&#x27;, and our team decided to create a little town where people collaborated across the internet to provide the perfect day through certain actions</p>',
        },
        {
          heading: 'progress',
          html:
            '<ul><li>08/23/2026 - coded the entire game in 1 day, with a team of 3</li></ul>',
        },
      ],
      links: [
        { label: 'demo', href: 'https://ele-na2011.github.io/perfect-day/' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/perfect-day' },
      ],
    },
    {
      id: 'mythicalos',
      title: 'mythicalOS (stardance)',
      year: '2026',
      teaser: 'mythical-themed web operating system',
      preview:
        'a mythical-themed web operating system with a desktop, taskbar, apps, and a hidden easter egg.',
      sections: [
        {
          heading: 'what it is',
          html:
            '<p>a mythical-themed web operating system, with a desktop, taskbar, numerous apps, as well as a hidden easter egg feature.</p>',
        },
        {
          heading: 'progress',
          html:
            '<ul><li>06/25/2026 - started the project</li><li>06/30/2026 - ship #1, also known as elenaOS was published</li><li>08/20/2026 - rebrand to mythicalOS, with a new theme and new features</li><li>09/15/2026 - added new features and improvements</li></ul>',
        },
      ],
      links: [
        { label: 'demo', href: 'https://ele-na2011.github.io/mythicalOS/' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/mythicalOS' },
      ],
    },
    {
      id: 'no-school',
      title: 'no.school (snowglobe/voyage)',
      year: '2026-2027',
      teaser: 'study/life organization dashboard',
      preview:
        'a study dashboard with shared to-do lists, a pomodoro timer, keyboard asmr, and rain sounds.',
      sections: [
        {
          heading: 'what it is',
          html:
            '<p>a study dashboard that incorporates the best of everything i use, from to-do lists shared with friends to keyboard asmr and rain sounds, i made it with the intention of being everything i ever need for studying.</p>',
        },
        {
          heading: 'progress',
          html:
            '<ul><li>08/30/2026 - initial commit</li><li>09/06/2026 - v1 pomodoro timer was shipped to hackclub snowglobe</li><li>12/17/2026 - added to-do list feature, started work to make it a study dashboard</li></ul>',
        },
      ],
      links: [
        { label: 'demo', href: 'https://noschool.xyz' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/pomodoro-timer/' },
      ],
    },
    {
      id: 'urban-forest',
      title: 'urban forest (hack the ridge 11)',
      year: '2026',
      teaser: 'flag useless spots to help the planet',
      preview:
        'an interactive map for flagging abandoned spaces so communities can turn them into climate projects.',
      sections: [
        {
          heading: 'what it is',
          html:
            '<p>an interactive web application that allows users to flag and report useless or abandoned spaces in their community, and allowing others to review, monitor, and eventually claim these spaces to create climate projects</p>',
        },
        {
          heading: 'progress',
          html:
            '<ul><li>12/06/2026 - hackathon, pitch, and submission</li></ul>',
        },
        {
          heading: 'what i learned',
          html:
            '<p>this was my third hackathon ever, but it was my first time leading a full team less experienced than i was. this really taught me a lot about how to effectively lead and teach others, all with the impending time crunch. there was also a hard-learned lesson about how hackathons aren&#x27;t always fair and there are different standards to hackathons.</p>',
        },
      ],
      links: [
        { label: 'demo', href: 'https://v0-urban-forest-project.vercel.app/' },
        { label: 'github repo', href: 'https://github.com/robert-tester11/urban-forest' },
      ],
    },
  ],

  /* ------------------------------------------------------------------------
     INSPIRATIONS — TEMPLATE ONLY for now (the old inspo section was removed
     and will be rewritten later). Add/remove a couple of entries below:

     entry shape: { title, note, image?, imageAlt?, href?, hrefLabel? }

     The card previews the first two entries; clicking the card opens the
     full list in the overlay. Add `group: 'reads'` etc. later if you want
     grouped subsections again.
     ------------------------------------------------------------------------ */
  inspiration: {
    title: 'inspirations',
    kicker: 'inspirations · template',
    lede: 'the full inspo list is being rewritten — here are a couple of entries for now.',
    entries: [
      {
        title: 'placeholder inspiration',
        note: 'swap this for a person, read, song, or show — one line on why it matters.',
      },
      {
        title: 'another placeholder',
        note: 'copy this object for each new entry, or rewrite this file however you like.',
      },
    ],
  },
};
