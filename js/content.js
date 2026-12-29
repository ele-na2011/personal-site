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
  /* The very first card in the helix: a short hello to the Projects area. */
  projectsIntro: {
    id: 'intro',
    kicker: "what i'm up to",
    title: "stuff i'm working on",
    year: 'onwards!',
    teaser: "what i'm dedicating my time to",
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
          html: 'featured on halton news, hit over 200 followers on instagram, made a website, etc.'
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
  id: 'hackathons',
  title: 'hackathons',
  year: '2026',
  teaser: 'a few ideas brought to life under a time limit',
  preview:
    'from computer vision to collaborative worlds and climate projects, a collection of things i have built at hackathons.',
  image: 'images/inkless.png',
    sections: [
    {
      heading: 'inkless | hack the valley 11',
      html:
        'i have always wanted a drawing tablet, but they can be expensive. at hack the valley 11, my team and i decided to explore a more accessible alternative. inkless uses computer vision to track a green LED as you write on a surface, translating those movements into digital writing that can be saved to a document and exported to google drive. built using python, yolov8, and html/css/javascript, this project was both a technical challenge and a genuinely fun experience. special thanks to alyah, keshia, and rinnah for making it such a memorable one :)',
    },
    {
      heading: 'daydream village | sunbeam toronto',
      html:
        'the theme for sunbeam toronto was "perfect day", which got us thinking about what that might look like if everyone could contribute to it. our team created a small online town where people could collaborate through different actions, each adding something to a shared experience. built in just one day using html, css, and javascript, this project was an opportunity to experiment with interactive design and collaboration. thank you to alyah and shreemayi for making it possible.',
    },
    {
      heading: 'urban forest | hack the ridge 11',
      html:
        'back in elementary school, i was part of our climate action team, where we worked on projects to improve our local environment. one of the challenges we kept running into was finding suitable spaces to bring our ideas to life. years later, that experience inspired urban forest, an interactive web application where users can flag abandoned or underused spaces in their communities. others can then review, monitor, and potentially claim these locations for climate-related projects. built using next.js, react, css, vercel, and openstreetmap, this was also my first time leading a team whose members had less hackathon experience than i did. balancing development, troubleshooting, and teaching within a limited timeframe taught me a great deal about communication and patience. thank you to robert, kayden, and pratyush for seeing the project through with me.',
    },
    {
      heading: 'what i took away',
      html:
        'what i enjoy most about hackathons is the opportunity to turn an idea into something tangible in such a short amount of time. every event has introduced me to new people, unfamiliar technologies, and challenges i would not necessarily encounter working on my own. whether a project turns out exactly as planned or not, i always leave with something new to learn from.',
    },
  ],
  links: [
    { label: 'inkless demo', href: 'https://i-want-a-drawing-tablet-but-im-brok-two.vercel.app/' },
    { label: 'inkless devpost', href: 'https://devpost.com/software/inkless-9fauve' },
    { label: 'inkless github', href: 'https://github.com/ele-na2011/i-want-a-drawing-tablet-but-im-broke' },
    { label: 'daydream village demo', href: 'https://ele-na2011.github.io/perfect-day/' },
    { label: 'daydream village github', href: 'https://github.com/ele-na2011/perfect-day' },
    { label: 'urban forest demo', href: 'https://v0-urban-forest-project.vercel.app/' },
    { label: 'urban forest github', href: 'https://github.com/robert-tester11/urban-forest' },
  ],
},

{
  id: 'hackclub',
  title: 'hackclub',
  year: '2026-2027',
  teaser: 'building things simply because i wanted to',
  preview:
    'a collection of personal projects developed through hack club programs, from a fantasy-inspired operating system to a cozy study dashboard.',
  image: 'images/mythicalOS.png',
    sections: [
    {
      heading: 'mythicalOS | stardance',
      html:
        'mythicalOS was inspired by everything my younger self believed in: mystical waterfalls, imaginary worlds, and all the impossible things i would see in dramas (humans can fly, trust). i wanted to bring a little of that imagination into something interactive and useful. the result was a fantasy-inspired web operating system, complete with a desktop, taskbar, and applications. built using html, css, and javascript, this project gave me the opportunity to experiment with interface design while creating something that felt distinctly my own.',
    },
    {
      heading: 'no.school | snowglobe/voyage',
      html:
        'i have a habit of opening far too many tabs whenever i sit down to study. between keeping track of assignments, setting timers, and finding the right background sounds, staying organized can become a task of its own. no.school grew out of the idea of bringing everything i regularly use into one place. with shared to-do lists, a pomodoro timer, keyboard asmr, and rain sounds, it is my attempt at creating a study space that feels both practical and comfortable to use.',
    },
    {
      heading: 'what i took away',
      html:
        'one of the things i appreciate most about hack club is the freedom to build around my own interests. unlike projects created for a specific competition or assignment, these have given me the space to experiment with ideas simply because i find them interesting. from translating childhood imagination into an interface to designing a tool i would genuinely use, both projects have reminded me how much i enjoy the creative side of programming.',
    },
  ],
  links: [
    { label: 'mythicalOS demo', href: 'https://ele-na2011.github.io/mythicalOS/' },
    { label: 'mythicalOS github', href: 'https://github.com/ele-na2011/mythicalOS' },
    { label: 'no.school demo', href: 'https://noschool.xyz' },
    { label: 'no.school github', href: 'https://github.com/ele-na2011/pomodoro-timer/' },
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
  heading: 'frc 1360 | a different kind of robotics',
  html:
    'although i have some experience with competitive robotics through vex, joining frc team 1360 has been a new experience altogether. as a rookie on the build and design team, i have been getting familiar with a different set of technical skills, design processes, and approaches to collaboration. one of my favourite parts so far has been meeting people from different schools around the area, each bringing their own experiences and perspectives to the team. it has been refreshing to work alongside people i might not have met otherwise, especially while learning something new together. between adjusting to a different style of robotics and getting to know everyone, there has been plenty to look forward to, and i am excited to see what the upcoming season brings.',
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
{
  id: 'miscellaneous',
  title: 'miscellaneous',
  year: 'ongoing',
  teaser: 'my chudlife crisis and my ongoing efforts to be less of a chud',
  preview:
    'everything that didnt fit into the other scores and a tiny bit more',
  image: 'images/rando picture.jpg',
    sections: [
    {
      heading: 'the chudlife crisis',
      html:
        'at some point, i came to the rather unfortunate realization that being good at the things i already knew how to do was not quite the same as actually improving. i had gotten a little too comfortable with what came naturally to me, and there were plenty of things i wanted to learn but had never gotten around to trying. naturally, i decided the most reasonable response was to start an ongoing campaign of self-improvement. whether this is character development or a very elaborate way of creating more problems for myself remains to be seen.',
    },
    {
      heading: 'ap physics 1 | academic character development',
      html:
        'for most of my academic life, understanding new concepts has come fairly easily to me. while convenient, this also meant i never really had to figure out how to study properly. so, in a questionable attempt to fix that, i decided to self-study ap physics 1, with the exam coming up in may. between teaching myself unfamiliar concepts, working through problems that do not immediately make sense, and learning to stay consistent without a teacher keeping me on track, i am slowly discovering that knowing how to learn is a skill in itself. perhaps signing up for an entire ap exam was a slightly dramatic place to start, but here we are.',
    },
    {
      heading: 'makeup | another skill issue',
      html:
        'somewhere in the middle of all this, i also decided it was time to properly learn how to do my makeup. what looked relatively simple turned out to involve an unreasonable amount of trial and error, from figuring out which techniques actually work for my features to learning that watching a tutorial and successfully recreating it are two very different things. it has been a surprisingly fun way to experiment with something creative, even if the occasional attempt suggests i still have a fair bit to learn.',
    },
    {
      heading: 'the side quests continue',
      html:
        'the more things i try, the more i realize how much there is that i still do not know. which is mildly inconvenient, considering the original goal was to become better at things, not discover an endless supply of new things to be bad at. still, i have come to appreciate the process of starting from scratch and slowly figuring things out. this is probably going to remain a rather unorganized collection of interests, experiments, and attempts at personal improvement. hopefully, future me will have something to show for it.',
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
        lede: 'things i put on (other than kpop) that actually help build character',
        entries: [
          {
            title: 'finch',
            note: 'a dystopian movie about a man, his dog, and a sentinent robot he created.',
          },
          {
            title: 'jujutsu kaisen',
            note: 'the literal singular anime i watch',
          },
          {
            title: 'love game in eastern fantasy',
            note: 'a touching story about how a fictional story can embody someones life',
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
