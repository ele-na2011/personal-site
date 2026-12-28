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
     preview: 'short paragraph shown in the overlay and on text-only cards',
     image: 'assets/img/project.png',      // OPTIONAL: replaces the gradient placeholder
     imageAlt: 'what the image shows',     // alt text for the real image
     imageSrcset: '...',                   // OPTIONAL: responsive srcset
     imageSizes: '(max-width: 900px) 86vw, 470px',
     sections: [                   // full write-up shown in the overlay
       { heading: 'the problem', html: '<p>...</p><ul><li>...</li></ul>' },
     ],
     links: [                      // optional links shown at the end of the overlay
       { label: 'demo', href: 'https://...' },
     ],
   }
   ========================================================================== */

window.siteContent = {
  /* background music: one looping track, started by #soundToggle.
     Put the file at this path (audio files are gitignored; see README). */
  audio: {
    track: 'assets/audio/concertoindmajor.mp3',
    volume: 0.55,
    fadeMs: 1000,
  },
  /* The very first card in the helix: a short hello to the Projects area. */
  projectsIntro: {
    id: 'intro',
    kicker: 'projects',
    title: 'projects',
    year: 'onwards!',
    teaser: "what i'm working on, what i've made, and what's next",
    preview:
      "a collection of things i've been working on — some for hackathons, some for school, and a few just because i couldn't stop thinking about them.",
    hint: 'click a card to read its story',
  },

  projects: [

    {
      id: 'sidequest',
      title: 'sidequest',
      year: '2026',
      teaser: 'making opportunities more accessible to canadian youth',
      preview:
        'a youth-led nonprofit magazine and network connecting canadian students with opportunities, resources, and each other.',
      sections: [
        {
          heading: 'where it started',
          html:
            'there are countless opportunities available to students, from internships and scholarships to competitions and networking events. however, finding them is often a challenge in itself. while the US has several established platforms dedicated to sharing these resources, canadian students have far fewer centralized spaces to turn to. i co-founded sidequest with the hope of changing that.',
        },
        {
          heading: 'what we do',
          html:
            'sidequest is a youth-led nonprofit publication and online community dedicated to making opportunities more accessible to canadian students. alongside sharing internships, scholarships, and other resources, our magazine gives students a platform to explore their interests, share their perspectives, and connect with others.',
        },
        {
          heading: 'little milestones',
          html:
            '07/30/2026 - assembled our executive team\n08/01/2026 - held our first full executive meeting\ngrew our publication to over 60 readers\nsecured an upcoming feature in halton news\nbegan preparing for a booth at a fellow nonprofit’s gala',
        },
        {
          heading: 'behind the scenes',
          html:
            'building sidequest has taught me that bringing an idea to life involves much more than simply having a vision. from coordinating a team of over 20 executives to managing meetings, communication, and the many details behind a growing publication, there has been plenty to learn along the way. i am especially grateful to my co-founder hargun, whose dedication has made this possible.',
        },
      ],
      links: [],
    },

    {
      id: 'inkless',
      title: 'inkless (hack the valley 11)',
      year: '2026',
      teaser: 'a drawing tablet, minus the tablet',
      preview:
        'a computer vision-based drawing app that turns an LED and a camera into a way to write on almost any surface.',
      sections: [
        {
          heading: 'where it started',
          html:
            'i have always wanted a drawing tablet, but they can be expensive. at hack the valley 11, my team and i decided to explore a more accessible alternative. inkless uses computer vision to track a green LED as you write on a surface, translating those movements into digital writing that can be saved to a document and exported to google drive. what began as a fairly simple idea turned into a project that was both challenging and genuinely fun to build. special thanks to alyah, keshia, and rinnah for making the experience such a memorable one :)',
        },
        {
          heading: 'made with',
          html: 'python, yolov8, html/css/js',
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
      teaser: 'a little town built around a perfect day',
      preview:
        'a collaborative online town where everyone can contribute a little something to someone else’s perfect day.',
      sections: [
        {
          heading: 'the idea',
          html:
            'the theme for sunbeam toronto was "perfect day", which got us thinking about what that might look like if everyone could contribute to it. our team created a small online town where people could collaborate through different actions, each adding something to a shared experience. built in just one day, this project was a fun opportunity to experiment with interactive design and collaboration. thank you to alyah and shreemayi for making it possible.',
        },
        {
          heading: 'made with',
          html: 'html, css, javascript',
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
      teaser: 'a little magic for your desktop',
      preview:
        'a mythical-themed web operating system inspired by childhood imagination, complete with a desktop, taskbar, and apps.',
      sections: [
        {
          heading: 'a childhood daydream',
          html:
            'this project was inspired by everything my younger self believed in: mystical waterfalls, imaginary worlds, and all the impossible things i would see in dramas (humans can fly, trust). i wanted to bring a little of that imagination into something interactive and useful. the result was mythicalOS, a web-based operating system that combines a fantasy-inspired interface with familiar desktop features.',
        },
        {
          heading: 'made with',
          html: 'html, css, javascript',
        },
      ],
      links: [
        { label: 'demo', href: 'https://ele-na2011.github.io/mythicalOS/' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/mythicalOS' },
      ],
    },

    {
      id: 'urban-forest',
      title: 'urban forest (hack the ridge 11)',
      year: '2026',
      teaser: 'giving forgotten spaces a second chance',
      preview:
        'an interactive map for identifying unused spaces and exploring how they could become community climate projects.',
      sections: [
        {
          heading: 'where it started',
          html:
            'back in elementary school, i was part of our climate action team, where we worked on projects to improve our local environment. one of the challenges we kept running into was finding suitable spaces to bring our ideas to life. years later, that experience inspired urban forest, an interactive web application where users can flag abandoned or underused spaces in their communities. others can then review, monitor, and potentially claim these locations for climate-related projects.',
        },
        {
          heading: 'what i took away',
          html:
            'this was my third hackathon, but my first time leading a team whose members had less experience than i did. balancing development, troubleshooting, and helping others learn within a limited timeframe taught me a great deal about communication and patience. i also came away with a better understanding of how different hackathons approach judging and evaluation. thank you to robert, kayden, and pratyush for seeing the project through with me.',
        },
        {
          heading: 'made with',
          html: 'next.js, react, css, vercel, openstreetmap',
        },
      ],
      links: [
        { label: 'demo', href: 'https://v0-urban-forest-project.vercel.app/' },
        { label: 'github repo', href: 'https://github.com/robert-tester11/urban-forest' },
      ],
    },

    {
      id: 'no-school',
      title: 'no.school (snowglobe/voyage)',
      year: '2026-2027',
      teaser: 'a more thoughtful space for studying',
      preview:
        'a study dashboard bringing together shared to-do lists, a pomodoro timer, keyboard sounds, and ambient rain.',
      sections: [
        {
          heading: 'the idea',
          html:
            'i have a habit of opening far too many tabs whenever i sit down to study. between keeping track of assignments, setting timers, and finding the right background sounds, staying organized can become a task of its own. no.school grew out of the idea of bringing everything i regularly use into one place. with shared to-do lists, a pomodoro timer, keyboard asmr, and rain sounds, it is my attempt at creating a study space that feels both practical and comfortable to use.',
        },
      ],
      links: [
        { label: 'demo', href: 'https://noschool.xyz' },
        { label: 'github repo', href: 'https://github.com/ele-na2011/pomodoro-timer/' },
      ],
    },

    {
      id: 'deca',
      title: 'woss deca',
      year: '2026-2027',
      teaser: 'sharing what i’ve learned through competition',
      preview:
        'teaching around 30 students each week about business, marketing, and the art of presenting an idea.',
      sections: [
        {
          heading: 'a different side of deca',
          html:
            'after competing in two very different events, i developed a habit of reflecting on every presentation and exam: what went well, what could have been stronger, and what i would approach differently next time. through woss deca, i have had the opportunity to turn those reflections into lessons for other students. every wednesday, i teach marketing competitors the concepts and skills relevant to their oral events, while also independently managing our virtual events cluster. teaching has given me a new appreciation for how much thought goes into explaining something clearly, especially when everyone learns a little differently.',
        },
      ],
      links: [
        { label: 'insta @wossdeca', href: '' },
      ],
    },

    {
      id: 'vex',
      title: 'vex robotics',
      year: '2025-2027',
      teaser: 'two seasons of building, documenting, and learning',
      preview:
        'from 8433V to 8433X, a look into my experiences with vex robotics, both on and off the field.',
      sections: [
        {
          heading: '8433V | push back',
          html:
            'my first season of vex robotics was a little bit of everything. alongside contributing to the build and scouting efforts, i took the lead on our engineering notebook and helped document the decisions, challenges, and progress behind our robot. at provincials, i also led our team’s interview efforts. despite being new to vex i found opportunities to take initiative and contribute wherever i could.',
        },
        {
          heading: '8433X | override',
          html:
            'this season, my focus has shifted primarily toward the engineering notebook, where i continue documenting our design process and the work that goes into each iteration. as we begin attending competitions, i also hope to contribute to scouting efforts and apply what i learned from my first season.',
        },
        {
          heading: "what i've learned",
          html:
            'robotics has taught me that there is much more to a successful team than the robot itself. from communicating design decisions to preparing for interviews and understanding other teams on the field, every part of the process matters. perhaps my biggest takeaway has been that leadership is not always about having a title, but about recognizing where you can contribute and taking the initiative to do so.',
        },
      ],
      links: [],
    },

    {
      id: 'robotics club',
      title: 'robotics fundraising',
      year: '2026-2027',
      teaser: 'leading a team to raise over $11,000',
      preview:
        'from cold emails to community events, the story of how our team raised over $11,000 to support our robotics season.',
      sections: [
        {
          heading: 'an unexpected beginning',
          html:
            'when i took on a leadership role within our robotics business team, fundraising was unfamiliar territory, especially since i had few connections to begin with. however, knowing how much a lack of funding could limit our season, i was determined to make a difference. i began reaching out to local businesses, developing sponsorship materials, and reconnecting with previous supporters. what started as a summer of cold emails gradually became a much larger effort, with our team raising over $11,000, including approximately $7,000–$8,000 through my own fundraising efforts.',
        },
        {
          heading: 'beyond the inbox',
          html:
            'in may, i organized our participation in a local youth vendor market, bringing together volunteers to create and sell merchandise in support of our team. beyond fundraising, the event gave us an opportunity to connect with our community. we met former woss students, spoke with local residents, and learned about organizations such as rotary club and lions club that could potentially support our work. it reminded me that building relationships can be just as valuable as securing funding.',
        },
        {
          heading: 'what i took away',
          html:
            'this experience changed the way i understood leadership. i initially hesitated to reach out to people i knew because i worried about asking too much of others. over time, i learned that fundraising is not simply about requesting support, but about communicating a purpose people can believe in. more importantly, i learned that making a meaningful contribution does not always require the position i originally envisioned for myself.',
        },
      ],
      links: [],
    },

  ],

  /* ------------------------------------------------------------------------
     INSPIRATIONS ? each sub-section below becomes its own helix card
     (#inspo-<id>). Add or remove a sub-section and it shows up automatically.

     section shape: { id, title, kicker?, lede?, entries: [
       { title, note, image?, imageAlt?, href?, hrefLabel? }
     ] }
     The card previews the first two entries; clicking it opens the full list.
     ------------------------------------------------------------------------ */
  inspiration: {
    kicker: 'inspirations',
    sections: [
      {
        id: 'reads',
        title: 'reads',
        kicker: 'inspo \u00b7 reads',
        lede: 'books and essays i keep coming back to, or that changed how i think for a bit.',
        entries: [
          {
            title: 'the song of achilles \u2014 madeline miller',
            note: 'i still think about the last chapter. it ruined me in the best way.',
          },
          {
            title: 'atomic habits \u2014 james clear',
            note: 'less about motivation, more about making the tiny boring things actually happen.',
          },
          {
            title: 'percy jackson (a forever reread)',
            note: 'started in grade five and never really stopped. comfort books are a genre.',
          },
        ],
      },
      {
        id: 'movies',
        title: 'movies & shows',
        kicker: 'inspo \u00b7 movies',
        lede: 'the things i put on when i need to feel something, or need the world to slow down.',
        entries: [
          {
            title: 'twenty five twenty one',
            note: 'a coming-of-age drama that made me want to try harder at the thing i love. fencing and violin feel weirdly similar.',
          },
          {
            title: 'spirited away',
            note: 'my go-to whenever i need two hours of quiet magic.',
          },
          {
            title: 'everything everywhere all at once',
            note: 'i cried, then immediately wanted to call my mom.',
          },
        ],
      },
      {
        id: 'music',
        title: 'music',
        kicker: 'inspo \u00b7 music',
        lede: 'what is usually playing in my headphones while i build things.',
        entries: [
          {
            title: 'tchaikovsky \u2014 violin concerto in d major, op. 35',
            note: 'the piece this entire website was built on. it consistently reminds me of what i could achieve if i just tried a bit more.',
          },
          {
            title: 'seventeen \u2014 "each season with its own beauty"',
            note: 'the quote at the top of this page. i think about it more than is probably normal.',
          },
          {
            title: 'yoon jeonghan',
            note: 'not even my bias, but he taught me a lot about mindset, thinking, and how to truly try my best.',
          },
        ],
      },
    ],
  },
}
