/* ==========================================================================
   elena yang — site content
   js/cards.js turns this data into individual helix cards (and the overlay
   that opens when a card is clicked). Edit here, not in index.html.

   PROJECT shape:
   {
     id: 'unique-slug',            // card id becomes "project-<id>"
     kicker: 'Project',            // small label above the title (card + expanded view).
                                   // examples: 'Project', 'Personal endeavor', 'Side quest',
                                   // 'Hobby', 'Research', 'In progress'. Shown as-is; falls
                                   // back to 'Project' if omitted or blank.
     kickerColor: 'coral',         // OPTIONAL palette key: 'coral' (default), 'lilac',
                                   // 'blush' or 'mauve' - all keep AA contrast.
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
  /* Floating music notes in the hero, About and Message sections.
     count/mobileCount per section; speed multiplies drift speed; soundSpeed
     is the extra multiplier while the music toggle is on. */
  musicNotes: {
    enabled: true,
    count: 10,
    mobileCount: 5,
    speed: 1,
    soundSpeed: 1.35,
    opacityMin: 0.16,
    opacityMax: 0.38,
    sizeMin: 14,
    sizeMax: 28,
    colors: ['#C9B3C3', '#9A7A94', '#F7D5D0'],
  },
  /* About Me scramble/decode: one-shot on scroll into view; charset includes
     letters, digits, symbols and music glyphs. durationMs is per visual line
     sweep, lineStaggerMs offsets each wrapped line. */
  aboutScramble: {
    enabled: true,
    durationMs: 1150,
    lineStaggerMs: 90,
    tickMs: 55,
    idleDelayMs: 160,
    charset: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789#%&@*+♪♫♩♭♯',
  },
  /* hero split-flap name: editable names, holds, and where the one-shot
     sequence settles. replayOnHover enables hover/tap replay (off). */
  heroName: {
    first: 'Elena',
    second: 'Qifei',
    holdFirstMs: 2000,
    holdSecondMs: 2500,
    endOn: 'Elena',
    staggerMs: 75,
    flipMs: 500,
    flashMs: 140,
    randomFlashes: 2,
    replayOnHover: false,
    chars: 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789',
  },
  /* The very first card in the helix: a short hello to the Projects area. */
  projectsIntro: {
    id: 'intro',
    kicker: "what i'm working on",
    title: "what i'm making",
    year: 'onwards!',
    teaser: "what i'm working on, what i've made, and what's next",
    preview:
      "a collection of things & stories i've been working on - some for hackathons, some for school, personal endeavors, and a few just because i couldn't stop thinking about them.",
    hint: 'click a card to read its story',
  },

  projects: [

    {
      id: 'sidequest',
      kicker: 'Personal endeavor',
      title: 'sidequest',
      year: '2026',
      teaser: 'making opportunities more accessible to canadian youth',
      preview:
        'a youth-led nonprofit magazine and network connecting canadian students with opportunities, resources, and each other.',
      image: 'images/sidequestlogo.png',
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
      kicker: 'Project',
      kickerColor: 'lilac', // optional palette key
      title: 'inkless (hack the valley 11)',
      year: '2026',
      teaser: 'a drawing tablet, minus the tablet',
      preview:
        'a computer vision-based drawing app that turns an LED and a camera into a way to write on almost any surface.',
      image: 'images/inkless.png',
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
      kicker: 'Project',
      title: 'daydream village (sunbeam toronto)',
      year: '2026',
      teaser: 'a little town built around a perfect day',
      preview:
        'a collaborative online town where everyone can contribute a little something to someone else’s perfect day.',
      image: 'images/daydreamvillage.png',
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
      kicker: 'Project',
      title: 'mythicalOS (stardance)',
      year: '2026',
      teaser: 'a little magic for your desktop',
      preview:
        'a mythical-themed web operating system inspired by childhood imagination, complete with a desktop, taskbar, and apps.',
      image: 'images/mythicalOS.png',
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
      kicker: 'Project',
      title: 'urban forest (hack the ridge 11)',
      year: '2026',
      teaser: 'giving forgotten spaces a second chance',
      preview:
        'an interactive map for identifying unused spaces and exploring how they could become community climate projects.',
      image: "images/urbanforest.png",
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
      kicker: 'Project',
      title: 'no.school (snowglobe/voyage)',
      year: '2026-2027',
      teaser: 'a more thoughtful space for studying',
      preview:
        'a study dashboard bringing together shared to-do lists, a pomodoro timer, keyboard sounds, and ambient rain.',
      image: 'images/noschool.png',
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
  kicker: 'Personal endeavor',
  title: 'deca',
  year: '2025-2027',
  teaser: 'a little business, a lot of thinking on my feet',
  preview:
    'from regional competitions to qualifying for icdc, and eventually teaching others, a collection of my experiences with deca.',
  image: 'images/deca.jpg',
    sections: [
    {
      heading: 'where it started',
      html:
        'my first year of deca was a bit of a rollercoaster. my partner and i placed first at regionals, which naturally came with some pretty high expectations heading into provincials. unfortunately, things did not quite go the way we had hoped. while the result was disappointing, it gave me a much better understanding of how unpredictable competitions can be, and how much there is to learn from the ones that do not go according to plan.',
    },
    {
      heading: 'an unexpected opportunity',
      html:
        'somewhere between regionals and provincials, we discovered the virtual business challenge (vbc), a competition that offered a completely different approach to business. we decided to give it a try and ended up ranking among the top two teams in the north atlantic region, qualifying for the international career development conference (icdc). although we ultimately chose not to attend, qualifying was an unexpected highlight of the season and introduced me to a side of business competitions i had not explored before.',
    },
    {
      heading: 'another season, another attempt',
      html:
        'this year, i returned to deca with a little more experience and a different perspective. so far, my team has placed third at regionals, and i am continuing to build on what i learned from my first season. between preparing for exams, working through case studies, and presenting solutions under pressure, i have come to appreciate how much of deca involves learning to adapt and think on your feet.',
    },
    {
      heading: 'passing it forward',
      html:
        'alongside competing, i have also had the opportunity to teach through woss deca. every wednesday, i work with around 30 marketing competitors, helping them understand the concepts and skills relevant to their oral events. i also independently manage our virtual events cluster. having experienced both successful and disappointing competitions myself, i try to bring those lessons into the way i teach, encouraging students to think critically about their approaches rather than simply memorize what to say.',
    },
    {
      heading: 'what i took away',
      html:
        'if there is one thing deca has taught me, it is that a single result rarely tells the whole story. some of my most valuable experiences have come from competitions that did not end the way i expected, while others have opened doors i had not even considered. between competing and teaching, deca has become a place where i can continue exploring my interest in business, challenging myself, and sharing what i learn along the way.',
    },
  ],
  links: [
    { label: 'insta @wossdeca', href: '' },
  ],
},

    {
  id: 'robotics',
  kicker: 'Hobby',
  title: 'robotics',
  year: '2025-2027',
  teaser: 'a little bit of everything, on and off the field',
  preview:
    'from engineering notebooks and competitions to fundraising and teaching, a collection of my experiences in robotics.',
  image: 'images/robot.jpg',
    sections: [
    {
      heading: '8433V | push back',
      html:
        'my first season of vex robotics was a little bit of everything. alongside contributing to the build and scouting efforts, i led the development of our engineering notebook, documenting the design decisions, challenges, and progress behind our robot. at provincials, i also took the lead on our team’s interview preparation and presentation. as my first year in vex, it was an opportunity to explore different aspects of competitive robotics and discover where i could contribute most.',
    },
    {
      heading: '8433X | override',
      html:
        'this season, my focus has shifted primarily toward the engineering notebook, where i continue documenting our design process, testing, and the decisions behind each iteration. i also hope to contribute to scouting as we begin attending competitions, building on the experience i gained during my first season.',
    },
    {
      heading: 'behind the scenes | fundraising',
      html:
        'alongside the technical side of robotics, i have also taken on a leadership role in our business team, helping secure the funding needed to support our season. what began with cold emails to local businesses gradually grew into a larger effort involving sponsorship packages, follow-ups with previous supporters, and community outreach. together, our team raised over $11,000, with approximately $7,000–$8,000 coming from my individual fundraising efforts. it has been an experience in learning how to communicate our team’s goals and build relationships with the people who support them.',
    },
    {
      heading: 'beyond the inbox',
      html:
        'in may, i organized our participation in a local youth vendor market, bringing together volunteers to create and sell merchandise in support of our team. beyond fundraising, the event gave us an opportunity to connect with our community. we met former woss students, spoke with local residents, and learned about organizations such as rotary club and lions club that could potentially support our work. it was a reminder that some of the most valuable opportunities begin with a simple conversation.',
    },
    {
      heading: 'beyond the workshop | outreach',
      html:
        'one of the most rewarding parts of robotics has been introducing younger students to engineering. through our outreach initiatives, we visit local elementary schools to run programs spanning four to six weeks, teaching groups of around 20–25 students once a week. each program focuses on a particular area of STEM, giving students the opportunity to explore technical concepts through hands-on activities.',
    },
    {
      heading: 'learning by doing',
      html:
        'our two most recent programs have focused on arduino, introducing students to the fundamentals of electronics and programming. working with younger students has taught me how important it is to explain complex ideas in a way that feels approachable, especially when someone is encountering them for the first time. it has also given me a greater appreciation for the patience and creativity involved in teaching.',
    },
    {
      heading: 'what i took away',
      html:
        'robotics has given me the opportunity to explore far more than just building a robot. between documenting engineering decisions, preparing for competitions, organizing fundraising efforts, and teaching younger students, i have come to appreciate how many different skills contribute to a successful team. more than anything, it has taught me the value of taking initiative, adapting to new responsibilities, and finding ways to contribute wherever they are needed.',
    },
  ],
  links: [],
},
{
  id: 'violin',
  kicker: 'Side quest',
  title: 'violin & orchestra',
  year: '2021-present',
  teaser: 'five years and a few thousand notes later',
  preview:
    'from solo practice to orchestral performances, a little look into the musical side of my life.',
  image: 'images/osyo.png',
    sections: [
    {
  heading: 'how we got here',
  html:
    'music has been part of my life for as long as i can remember. from preschool music classes to singing in the oakville children’s choir, some of my earliest memories involve music in one way or another. i eventually found my way to the piano, which i played for five years and became surprisingly good at, considering my hands were (and still are) ridiculously small. unfortunately, tiny hands and increasingly complicated piano repertoire were not the greatest combination, so i eventually decided to give violin a try. five years later, here we are. between preparing for recitals, working toward my rcm level 7, and practicing pieces that occasionally make me question my decisions, violin has become a familiar part of my everyday life. while progress is not always as quick as i would like, there is something incredibly rewarding about returning to a piece and realizing how far i have come.',
},
    {
      heading: 'finding my place in the orchestra',
      html:
        'outside of solo playing, i am part of the oakville symphony youth orchestra (osyo). last season, i played second violin, and this year, i moved into the first violin section. we perform three concerts each year, and being part of the orchestra has given me a different perspective on music. there is something special about hearing all the individual parts come together, especially after weeks of rehearsing passages that sometimes seem to make very little sense on their own.',
    },
    {
      heading: 'a few notes for the future',
      html:
        'alongside continuing with orchestra and my rcm studies, one of my longer-term goals is to work toward the oakville symphony orchestra’s de clara youth artist award by grade 12. it is an ambitious goal, and one i am still working toward, but i like having something to aim for. for now, i am focusing on becoming a stronger musician, taking on more challenging repertoire, and enjoying the process of getting there.',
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
  /* Short landing card that comes right before the inspiration shelves. */
  inspirationIntro: {
    id: 'intro',
    kicker: 'inspirations',
    title: 'things that inspire me',
    year: 'little loves',
    teaser: 'reads, movies, music, and people who made me cry way too much.',
    preview:
      "a little shelf of what i keep coming back to - books that rewired my brain, movies i rewatch when i need to feel something, and the songs usually playing in my headphones. poke around, maybe you'll find something for your own list.",
    hint: 'scroll for reads, movies + music',
  },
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
            title: 'zero to one \u2014 blake masters & peter thiel ',
            note: 'this book taught me some of the best lessons about how to differentiate myself from my world.',
          },
          {
            title: 'the psychology of money \u2014 morgan housel',
            note: 'really shows how greed can completely reset wealth.',
          },
          {
            title: 'a short history of everything \u2014 bill bryson',
            note: 'its really comforting to know how a lot of scientists died or had their work stolen',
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
            title: 'finch',
            note: 'a dystopian movie about a man, his dog, and a sentinent robot he created.',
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
            title: 'stray kids \u2014 "hellevator"',
            note: 'i dont understand half the lyrics, but i get the gist of the message',
          },
          {
            title: 'gem tang \u2014 grey wolf',
            note: 'how society treats the weak lol pretty much',
          },
        ],
      },
    ],
  },
}
