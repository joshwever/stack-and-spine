function toggleAddItemForm() {
    const main = document.getElementById('main-layout');
    const form = document.getElementById('add-item-form');
    const btn = document.getElementById('toggle-add-form-btn');
    const icon = document.getElementById('toggle-add-form-icon');
    const isHidden = form.classList.toggle('hidden');
    const isExpanded = !isHidden;

    main.setAttribute('data-expanded', String(isExpanded));
    btn.setAttribute('aria-expanded', String(isExpanded));
    btn.setAttribute('title', isExpanded ? 'Minimize Add to Collection form' : 'Expand Add to Collection form');
    icon.classList.toggle('rotate-45', isExpanded);
}

function updateActivePill(selectedType) {
    const ringMap = {
        '': 'ring-white/40',
        'BOOK': 'ring-indigo-400',
        'EBOOK': 'ring-violet-400',
        'BLU_RAY': 'ring-sky-400',
        'DVD': 'ring-amber-400'
    };
    const allRings = ['ring-2', 'ring-white/40', 'ring-indigo-400', 'ring-violet-400', 'ring-sky-400', 'ring-amber-400'];

    document.querySelectorAll('#stats-pills [data-filter-type]').forEach((btn) => {
        btn.classList.remove(...allRings);
        if (btn.getAttribute('data-filter-type') === selectedType) {
            btn.classList.add('ring-2', ringMap[selectedType] || 'ring-white/40');
        }
    });
}

function filterByType(mediaType) {
    const select = document.getElementById('type');
    if (select) {
        select.value = mediaType;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    updateActivePill(mediaType);
}

document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('type');
    if (select) {
        select.addEventListener('change', () => updateActivePill(select.value));
    }
});

async function lookupMetadata() {
    const form = document.getElementById('add-item-form');
    const type = document.getElementById('add-media-type').value;
    const query = document.getElementById('lookup-query').value.trim();
    const status = document.getElementById('lookup-status');

    if (!query) {
        status.textContent = 'Enter an ISBN (for books) or movie title first.';
        status.className = 'text-[11px] text-amber-400';
        return;
    }

    status.textContent = 'Looking up metadata...';
    status.className = 'text-[11px] text-slate-400';

    try {
        const resp = await fetch(`/api/lookup?type=${encodeURIComponent(type)}&q=${encodeURIComponent(query)}`);
        const data = await resp.json();

        if (!data.found) {
            status.textContent = data.message || 'No matching metadata found.';
            status.className = 'text-[11px] text-amber-400';
            return;
        }

        const setField = (name, value) => {
            if (value !== undefined && value !== null && value !== '') {
                const el = form.querySelector(`[name="${name}"]`);
                if (el) el.value = value;
            }
        };

        setField('title', data.title);
        setField('creator', data.creator);
        setField('releaseYear', data.releaseYear);
        setField('genre', data.genre);
        setField('identifierCode', data.identifierCode);
        setField('description', data.description);
        setField('attrKey1', data.attrKey1);
        setField('attrVal1', data.attrVal1);
        setField('attrKey2', data.attrKey2);
        setField('attrVal2', data.attrVal2);

        status.textContent = `Auto-filled from ${data.source}!`;
        status.className = 'text-[11px] text-emerald-400';
    } catch (err) {
        status.textContent = 'Lookup failed: ' + err.message;
        status.className = 'text-[11px] text-rose-400';
    }
}

const ATTRIBUTE_GUIDES = {
    BOOK: {
        label: 'Book Attributes',
        items: [
            ['Status', 'Unread, Reading, Finished'],
            ['Format', 'Hardcover, Paperback, Trade Paperback, Mass Market'],
            ['Publisher', 'Publisher or imprint (e.g., Tor Books, Penguin)'],
            ['Pages', 'Total page count (e.g., 412)'],
            ['Edition', '1st Edition, Illustrated, Anniversary, Signed'],
            ['Series', 'Series name & number (e.g., Dune #1)'],
            ['Language', 'English, Japanese, etc.'],
            ['Condition', 'New, Fine, Very Good, Good']
        ]
    },
    EBOOK: {
        label: 'E-Book Attributes',
        items: [
            ['Status', 'Unread, Reading, Finished'],
            ['Format', 'EPUB, PDF, MOBI, AZW3, CBZ'],
            ['Publisher', 'Publisher or imprint'],
            ['Pages', 'Approximate page count'],
            ['Series', 'Series name & number'],
            ['Source', 'Kindle, Kobo, Humble Bundle, OneDrive'],
            ['DRM', 'DRM-Free, Kindle DRM'],
            ['Language', 'English, etc.']
        ]
    },
    BLU_RAY: {
        label: 'Blu-Ray Attributes',
        items: [
            ['Trailer', 'Direct https:// YouTube URL (overrides the card\'s Watch Trailer button)'],
            ['Format', '4K UHD Blu-Ray, Standard Blu-Ray, SteelBook, Collector\'s Edition'],
            ['Resolution', '4K UHD (2160p), 1080p HD'],
            ['HDR', 'Dolby Vision, HDR10+, HDR10'],
            ['Audio', 'Dolby Atmos, DTS-HD MA 5.1, LPCM'],
            ['Region', 'Region Free, Region A, Region B'],
            ['Studio', 'Studio or distributor (e.g., Criterion, A24, Warner Bros.)'],
            ['Runtime', 'Duration (e.g., 124 min)'],
            ['Discs', 'Number of discs (e.g., 2)'],
            ['Rating', 'Viewer or TMDB rating (e.g., 8.4 / 10)'],
            ['TMDB ID', 'The Movie Database numeric ID']
        ]
    },
    DVD: {
        label: 'DVD Attributes',
        items: [
            ['Trailer', 'Direct https:// YouTube URL (overrides the card\'s Watch Trailer button)'],
            ['Format', 'Standard DVD, Widescreen, Special Edition, Box Set'],
            ['Region', 'Region 1, Region 2, Region Free'],
            ['Aspect Ratio', '16:9 Anamorphic, 4:3 Fullscreen'],
            ['Audio', 'Dolby Digital 5.1, Stereo 2.0'],
            ['Studio', 'Studio or distributor'],
            ['Runtime', 'Duration (e.g., 118 min)'],
            ['Discs', 'Number of discs (e.g., 1)'],
            ['Rating', 'Viewer or TMDB rating (e.g., 8.0 / 10)'],
            ['TMDB ID', 'The Movie Database numeric ID']
        ]
    }
};

function renderAttributesHelpContent(container) {
    const form = container.closest('form');
    const select = form ? form.querySelector('select[name="mediaType"]') : null;
    const mediaType = (select && select.value) || 'BOOK';
    const guide = ATTRIBUTE_GUIDES[mediaType] || ATTRIBUTE_GUIDES.BOOK;

    const titleEl = container.querySelector('[data-attr-help-title]');
    const listEl = container.querySelector('[data-attr-help-list]');
    if (titleEl) {
        titleEl.textContent = guide.label;
    }
    if (listEl) {
        listEl.innerHTML = '';
        guide.items.forEach(([key, desc]) => {
            const li = document.createElement('li');
            li.className = 'flex items-start gap-1.5';
            const k = document.createElement('span');
            k.className = 'font-mono text-indigo-300 shrink-0';
            k.textContent = key + ':';
            const v = document.createElement('span');
            v.className = 'text-slate-300';
            v.textContent = desc;
            li.appendChild(k);
            li.appendChild(v);
            listEl.appendChild(li);
        });
    }
}

function toggleAttributesHelp(button) {
    const container = button.closest('[data-attr-help-container]');
    if (!container) return;
    const popover = container.querySelector('[data-attr-help-popover]');
    if (!popover) return;

    const willOpen = popover.classList.contains('hidden');
    // Close any other open attribute help popovers first
    document.querySelectorAll('[data-attr-help-popover]:not(.hidden)').forEach((el) => {
        el.classList.add('hidden');
        const btn = el.closest('[data-attr-help-container]')?.querySelector('button[aria-expanded]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    });

    if (willOpen) {
        renderAttributesHelpContent(container);
        popover.classList.remove('hidden');
        button.setAttribute('aria-expanded', 'true');
    }
}

function closeAttributesHelp(button) {
    const container = button.closest('[data-attr-help-container]');
    if (!container) return;
    const popover = container.querySelector('[data-attr-help-popover]');
    if (popover) popover.classList.add('hidden');
    const trigger = container.querySelector('button[aria-expanded]');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
}

// Keep any open Attributes help popover synced if the user changes Media Type
document.addEventListener('change', (e) => {
    if (e.target && e.target.matches('select[name="mediaType"]')) {
        const form = e.target.closest('form');
        const container = form ? form.querySelector('[data-attr-help-container]') : null;
        const popover = container ? container.querySelector('[data-attr-help-popover]') : null;
        if (popover && !popover.classList.contains('hidden')) {
            renderAttributesHelpContent(container);
        }
    }
});

// Close open Attributes help popovers on outside click or Escape key
document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-attr-help-container]')) {
        document.querySelectorAll('[data-attr-help-popover]:not(.hidden)').forEach((el) => {
            el.classList.add('hidden');
            const btn = el.closest('[data-attr-help-container]')?.querySelector('button[aria-expanded]');
            if (btn) btn.setAttribute('aria-expanded', 'false');
        });
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('[data-attr-help-popover]:not(.hidden)').forEach((el) => {
            el.classList.add('hidden');
            const btn = el.closest('[data-attr-help-container]')?.querySelector('button[aria-expanded]');
            if (btn) btn.setAttribute('aria-expanded', 'false');
        });
    }
});
