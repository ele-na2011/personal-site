const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
const SUPABASE_URL = 'https://omdeuvzwkqikxxjsgtsy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VuZ2OfHVgfJG9eCrRJmDow_D_xj4h99';

navToggle?.addEventListener('click', () => {
    if (!navLinks) return;
    const isOpen = navLinks.classList.toggle('open');
    navToggle.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', isOpen);
});

// Auto-close the mobile menu if window is resized back to desktop width
window.addEventListener('resize', () => {
    if (window.innerWidth > 640 && navLinks?.classList.contains('open')) {
        navLinks.classList.remove('open');
        navToggle?.classList.remove('open');
        navToggle?.setAttribute('aria-expanded', 'false');
    }
});

document.body.classList.add('motion-ready');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const typewriterTargets = new Set();
const motionTargets = new Set();
let revealObserver;
const pageElements = [...document.body.children].filter(element =>
    !element.matches('.site-header, footer, script, .overlay')
);

function isAnimatable(element) {
    return element instanceof Element &&
        !element.closest('.site-header, footer, script, .overlay, template');
}

function registerHeading(element) {
    if (
        !isAnimatable(element) ||
        !element.matches('h1, h2, h3') ||
        element.closest('[data-carousel]') ||
        typewriterTargets.has(element)
    ) return;

    typewriterTargets.add(element);
    element.dataset.fullText = element.textContent.trim();
    element.classList.add('typewriter');
}

function registerMotionTarget(element) {
    if (!isAnimatable(element) || motionTargets.has(element)) return;
    motionTargets.add(element);
    element.classList.add('motion-target');
}

document.querySelectorAll('h1, h2, h3').forEach(registerHeading);
pageElements.forEach(registerMotionTarget);

function typeText(element) {
    if (reducedMotion || !typewriterTargets.has(element) || element.dataset.typed === 'true') {
        return Promise.resolve();
    }

    const text = element.dataset.fullText;
    if (!text) return Promise.resolve();

    element.dataset.typed = 'true';
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
        if (node.data.trim()) textNodes.push(node);
    }

    const speed = element.matches('h1') ? 55 : 35;

    return textNodes.reduce((sequence, textNode) => sequence.then(() => {
        const text = textNode.data;
        textNode.data = '';
        let index = 0;

        return new Promise(resolve => {
            const timer = window.setInterval(() => {
                textNode.data += text[index];
                index += 1;
                if (index >= text.length) {
                    window.clearInterval(timer);
                    resolve();
                }
            }, speed);
        });
    }), Promise.resolve());
}

function revealSectionContent(heading) {
    const section = heading.parentElement;
    if (!section) return;

    let sibling = heading.nextElementSibling;
    while (sibling && !sibling.matches('h1, h2, h3')) {
        sibling.classList.add('is-visible');
        sibling.querySelectorAll('.motion-target').forEach(target => {
            target.classList.add('is-visible');
        });
        sibling = sibling.nextElementSibling;
    }
}

async function revealHeading(heading) {
    if (heading.dataset.revealed === 'true') return;
    heading.dataset.revealed = 'true';
    heading.classList.add('is-visible');
    await typeText(heading);
    revealSectionContent(heading);
}

if ('IntersectionObserver' in window && !reducedMotion) {
    revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            if (typewriterTargets.has(entry.target)) {
                revealHeading(entry.target);
            } else {
                entry.target.classList.add('is-visible');
            }
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.1 });

    typewriterTargets.forEach(target => revealObserver.observe(target));
    motionTargets.forEach(target => revealObserver.observe(target));
} else {
    typewriterTargets.forEach(target => {
        target.classList.add('is-visible');
        target.dataset.typed = 'true';
    });
    motionTargets.forEach(target => {
        target.classList.add('is-visible');
    });
}

const dynamicContentObserver = new MutationObserver(records => {
    records.forEach(record => {
        record.addedNodes.forEach(node => {
            if (!(node instanceof Element)) return;
            if (node.matches('h1, h2, h3')) registerHeading(node);
            node.querySelectorAll('h1, h2, h3').forEach(registerHeading);
            if (revealObserver) {
                if (node.matches('h1, h2, h3')) revealObserver.observe(node);
                node.querySelectorAll('h1, h2, h3').forEach(heading => {
                    revealObserver.observe(heading);
                });
            } else if (reducedMotion) {
                node.querySelectorAll('h1, h2, h3').forEach(heading => {
                    heading.classList.add('is-visible');
                });
            }
            if (pageElements.includes(node)) registerMotionTarget(node);
            node.querySelectorAll('.motion-target').forEach(registerMotionTarget);
        });
    });
});

dynamicContentObserver.observe(document.body, { childList: true, subtree: true });

const guestbookForm = document.getElementById('guestbookForm');
const guestbookMessages = document.getElementById('guestbookMessages');
const guestbookStatus = document.getElementById('guestbookStatus');
const guestbookConfigured = !SUPABASE_URL.startsWith('YOUR_') &&
    !SUPABASE_ANON_KEY.startsWith('YOUR_');

function setGuestbookStatus(message, isError = false) {
    if (!guestbookStatus) return;
    guestbookStatus.textContent = message;
    guestbookStatus.classList.toggle('error', isError);
}

async function supabaseRequest(path, options = {}) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        ...options,
        headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        const details = await response.text();
        throw new Error(details || `Request failed with status ${response.status}`);
    }

    return response.status === 204 ? null : response.json();
}

function renderGuestbookMessages(messages) {
    if (!guestbookMessages) return;
    guestbookMessages.replaceChildren();

    if (!messages.length) {
        const emptyMessage = document.createElement('p');
        emptyMessage.textContent = 'be the first to sign it!';
        guestbookMessages.append(emptyMessage);
        return;
    }

    messages.forEach(message => {
        const card = document.createElement('article');
        card.className = 'guestbook-message';
        card.tabIndex = 0;
        card.setAttribute('aria-label', `Message from ${message.name}`);

        const cardInner = document.createElement('div');
        cardInner.className = 'guestbook-message-inner';
        const front = document.createElement('div');
        front.className = 'guestbook-message-front';
        const back = document.createElement('div');
        back.className = 'guestbook-message-back';
        const name = document.createElement('h4');
        name.textContent = message.name;
        const body = document.createElement('p');
        body.textContent = message.message;
        const date = document.createElement('time');
        date.dateTime = message.created_at;
        date.textContent = new Date(message.created_at).toLocaleDateString();

        front.append(name, date);
        back.append(body);
        cardInner.append(front, back);
        card.append(cardInner);
        guestbookMessages.append(card);
    });
}

guestbookMessages?.addEventListener('click', event => {
    const card = event.target.closest('.guestbook-message');
    if (card) card.classList.toggle('is-flipped');
});

guestbookMessages?.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('.guestbook-message');
    if (!card) return;
    event.preventDefault();
    card.classList.toggle('is-flipped');
});

async function loadGuestbookMessages() {
    if (!guestbookMessages) return;
    if (!guestbookConfigured) {
        guestbookMessages.replaceChildren();
        const setupMessage = document.createElement('p');
        setupMessage.textContent = 'guestbook setup is not complete yet.';
        guestbookMessages.append(setupMessage);
        return;
    }

    try {
        const messages = await supabaseRequest(
            'guestbook_messages?select=name,message,created_at&order=created_at.desc&limit=50'
        );
        renderGuestbookMessages(messages);
    } catch (error) {
        console.error('Unable to load guestbook messages:', error);
        guestbookMessages.replaceChildren();
        const errorMessage = document.createElement('p');
        errorMessage.textContent = 'please refresh the page';
        guestbookMessages.append(errorMessage);
    }
}

guestbookForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!guestbookConfigured) {
        setGuestbookStatus('the guestbook is not configured yet.', true);
        return;
    }

    const formData = new FormData(guestbookForm);
    const name = String(formData.get('name') || '').trim();
    const message = String(formData.get('message') || '').trim();
    if (formData.get('website') || !name || !message) return;

    const submitButton = guestbookForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    setGuestbookStatus('posting...');

    try {
        await supabaseRequest('guestbook_messages', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ name, message })
        });
        guestbookForm.reset();
        setGuestbookStatus('your message is on the wall!');
        await loadGuestbookMessages();
    } catch (error) {
        console.error('Unable to post guestbook message:', error);
        setGuestbookStatus('please refresh the page', true);
    } finally {
        submitButton.disabled = false;
    }
});

loadGuestbookMessages();

const spotifyStatus = document.getElementById('spotifyStatus');
const spotifyTopItems = document.getElementById('spotifyTopItems');
const spotifyArtists = document.getElementById('spotifyArtists');
const spotifyTracks = document.getElementById('spotifyTracks');

function setSpotifyStatus(message, isError = false) {
    if (!spotifyStatus) return;
    spotifyStatus.textContent = message;
    spotifyStatus.classList.toggle('error', isError);
}

function renderSpotifyItems(container, items, type) {
    if (!container) return;
    container.replaceChildren();

    items.forEach((item, index) => {
        const link = document.createElement('a');
        link.className = 'spotify-item';
        link.href = item.external_urls?.spotify || '#';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        const imageUrl = type === 'artist'
            ? item.images?.[item.images.length - 1]?.url
            : item.album?.images?.[item.album.images.length - 1]?.url;

        if (imageUrl) {
            const image = document.createElement('img');
            image.src = imageUrl;
            image.alt = '';
            image.loading = 'lazy';
            link.append(image);
        }

        const copy = document.createElement('span');
        copy.className = 'spotify-item-copy';
        const name = document.createElement('strong');
        name.textContent = item.name;
        copy.append(name);

        if (type === 'track') {
            const artist = document.createElement('small');
            artist.textContent = item.artists.map(person => person.name).join(', ');
            copy.append(artist);
        }

        const rank = document.createElement('span');
        rank.className = 'spotify-rank';
        rank.textContent = String(index + 1).padStart(2, '0');

        link.append(copy, rank);
        container.append(link);
    });
}

async function loadSpotifyTopItems() {
    if (!spotifyTopItems) return;
    setSpotifyStatus('loading your top music...');

    try {
        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/spotify-top-items`,
            {
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: `Bearer ${SUPABASE_ANON_KEY}`
                }
            }
        );
        if (!response.ok) throw new Error(await response.text());
        const { artists, tracks } = await response.json();

        renderSpotifyItems(spotifyArtists, artists, 'artist');
        renderSpotifyItems(spotifyTracks, tracks, 'track');
        spotifyTopItems.hidden = false;
        setSpotifyStatus('top music from the past ~6 months');
    } catch (error) {
        console.error('Unable to load Spotify top items:', error);
        setSpotifyStatus('could not load your Spotify top items.', true);
    }
}

loadSpotifyTopItems();

document.querySelectorAll('[data-carousel]').forEach(carousel => {
    const slides = [...carousel.querySelectorAll('[data-slide]')];
    const previousButton = carousel.querySelector('[data-previous]');
    const nextButton = carousel.querySelector('[data-next]');
    const status = carousel.querySelector('[data-status]');
    let activeIndex = slides.findIndex(slide => slide.classList.contains('is-active'));

    if (!slides.length || !previousButton || !nextButton || !status) return;
    if (activeIndex < 0) activeIndex = 0;

    const showSlide = index => {
        activeIndex = (index + slides.length) % slides.length;
        slides.forEach((slide, slideIndex) => {
            const isActive = slideIndex === activeIndex;
            slide.classList.toggle('is-active', isActive);
            slide.setAttribute('aria-hidden', String(!isActive));
            slide.toggleAttribute('inert', !isActive);
        });
        status.textContent = `${activeIndex + 1} / ${slides.length}`;
    };

    previousButton.addEventListener('click', () => showSlide(activeIndex - 1));
    nextButton.addEventListener('click', () => showSlide(activeIndex + 1));
    showSlide(activeIndex);
});
