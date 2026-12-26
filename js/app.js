class ReactionTest {
    constructor() {
        this.times = [];
        this.currentRound = 0;
        this.totalRounds = 5;
        this.gameMode = 'classic';
        this.isActive = false;
        this.startTime = null;
        this.waitTimeout = null;
        this.autoStartConsumed = false;
        this.entrySurface = this.getEntrySurface();
        this.cacheElements();
        this.bindEvents();
        this.initialize();
    }

    cacheElements() {
        this.introScreen = document.getElementById('intro-screen');
        this.gameScreen = document.getElementById('game-screen');
        this.resultScreen = document.getElementById('result-screen');
        this.gameArea = document.getElementById('game-area');
        this.gameStatus = document.getElementById('game-status');
        this.roundNumber = document.getElementById('round-number');
        this.totalRoundsElement = document.getElementById('total-rounds');
        this.timerDisplay = document.getElementById('timer-display');
        this.averageTime = document.getElementById('avg-time');
        this.timeList = document.getElementById('time-list');
        this.startButton = document.getElementById('start-btn');
        this.retryButton = document.getElementById('retry-btn');
        this.shareButton = document.getElementById('share-btn');
        this.classicButton = document.getElementById('mode-classic');
        this.challengeButton = document.getElementById('mode-challenge');
        this.challengeStats = document.getElementById('challenge-stats');
        this.challengeBest = document.getElementById('challenge-best');
        this.challengeWorst = document.getElementById('challenge-worst');
        this.challengeConsistency = document.getElementById('challenge-consistency');
        this.languageToggle = document.getElementById('lang-toggle');
        this.languageMenu = document.getElementById('lang-menu');
        this.languageOptions = [...document.querySelectorAll('.lang-option')];
    }

    bindEvents() {
        this.startButton?.addEventListener('click', () => this.startTest('intro_primary'));
        this.retryButton?.addEventListener('click', () => this.startTest('retry'));
        this.shareButton?.addEventListener('click', () => this.shareResult());
        this.classicButton?.addEventListener('click', () => this.setMode('classic'));
        this.challengeButton?.addEventListener('click', () => this.setMode('challenge'));
        // The finger touching the screen counts. A click only comes when it is lifted again, which adds the length of the press.
        this.gameArea?.addEventListener('pointerdown', () => this.handleResponse());
        // Screen readers press without a pointer: those clicks have detail 0.
        this.gameArea?.addEventListener('click', (event) => {
            if (event.detail === 0) this.handleResponse();
        });
        this.gameArea?.addEventListener('keydown', (event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            this.handleResponse();
        });
        this.languageToggle?.addEventListener('click', () => {
            this.languageMenu?.classList.toggle('hidden');
        });
        this.languageOptions.forEach((option) =>
            option.addEventListener('click', async () => {
                await window.i18n?.setLanguage?.(option.dataset.lang);
                this.languageMenu?.classList.add('hidden');
                this.updateLanguageButton();
                this.configureRelatedLinks();
                if (!this.resultScreen.classList.contains('hidden')) this.renderResult();
            }),
        );
        document.addEventListener('click', (event) => {
            if (!event.target.closest('.language-selector'))
                this.languageMenu?.classList.add('hidden');
        });
        this.bindTheme();
    }

    bindTheme() {
        const button = document.getElementById('theme-toggle');
        if (!button) return;
        const saved = localStorage.getItem('theme') || 'light';
        document.documentElement.dataset.theme = saved;
        button.textContent = saved === 'light' ? '🌙' : '☀️';
        button.addEventListener('click', () => {
            const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
            document.documentElement.dataset.theme = next;
            localStorage.setItem('theme', next);
            button.textContent = next === 'light' ? '🌙' : '☀️';
        });
    }

    async initialize() {
        try {
            await window.i18n?.init?.();
        } catch (error) {
            console.warn('i18n init failed:', error.message);
        }
        this.updateLanguageButton();
        this.configureRelatedLinks();
        const loader = document.getElementById('app-loader');
        if (loader) {
            loader.classList.add('hidden');
            setTimeout(() => loader.remove(), 300);
        }
        this.track('reaction_test_view', {
            entry_surface: this.entrySurface || 'direct',
        });
        const params = new URLSearchParams(location.search || '');
        if (params.get('start') === '1' && !this.autoStartConsumed) {
            this.autoStartConsumed = true;
            setTimeout(() => this.startTest(this.entrySurface || 'url_start'), 80);
        }
    }

    getEntrySurface() {
        const value = new URLSearchParams(location.search || '').get('surface') || '';
        return /^[A-Za-z0-9_.-]{1,80}$/.test(value) ? value : '';
    }

    track(name, params = {}) {
        if (typeof gtag === 'function') gtag('event', name, params);
    }

    updateLanguageButton() {
        const language = window.i18n?.getCurrentLanguage?.() || 'ko';
        this.languageOptions.forEach((option) => {
            option.classList.toggle('active', option.dataset.lang === language);
        });
    }

    configureRelatedLinks() {
        let lang = document.documentElement.lang || window.i18n?.getCurrentLanguage?.() || 'ko';
        const supported = ['ko', 'en', 'zh', 'hi', 'ru', 'ja', 'es', 'pt', 'id', 'tr', 'de', 'fr'];
        if (!supported.includes(lang)) lang = 'ko';

        document.querySelectorAll('.related-tests a.related-card, .related-games a').forEach((link) => {
            try {
                const u = new URL(link.getAttribute('href'), window.location.origin);
                u.searchParams.set('lang', lang);
                u.searchParams.set('source', 'reaction_test');
                link.href = u.pathname + u.search;
            } catch (_) {}

            if (!link.dataset.trackedCta) {
                link.dataset.trackedCta = 'true';
                link.addEventListener('click', () => {
                    const dest = link.getAttribute('href');
                    this.track('content_cta_click', {
                        cta_surface: 'reaction_test_related',
                        destination: dest,
                        source: 'reaction_test',
                        lang: lang
                    });
                });
            }
        });
    }

    setMode(mode) {
        this.gameMode = mode === 'challenge' ? 'challenge' : 'classic';
        this.totalRounds = this.gameMode === 'challenge' ? 20 : 5;
        this.classicButton?.classList.toggle('active', this.gameMode === 'classic');
        this.challengeButton?.classList.toggle('active', this.gameMode === 'challenge');
    }

    startTest(surface = 'intro_primary') {
        clearTimeout(this.waitTimeout);
        this.times = [];
        this.earlyTaps = 0;
        this.currentRound = 0;
        this.totalRoundsElement.textContent = this.totalRounds;
        this.showScreen('game');
        this.track('reaction_test_start', { entry_surface: surface });
        this.nextRound();
    }

    showScreen(name) {
        for (const [key, screen] of Object.entries({
            intro: this.introScreen,
            game: this.gameScreen,
            result: this.resultScreen,
        })) {
            screen?.classList.toggle('active', key === name);
            screen?.classList.toggle('hidden', key !== name);
        }
        if (name === 'result') {
            window.scrollTo(0, 0);
            document.querySelector('#result-screen h2')?.focus?.({ preventScroll: true });
        }
    }

    nextRound() {
        this.currentRound += 1;
        if (this.currentRound > this.totalRounds) {
            this.finishTest();
            return;
        }
        this.roundNumber.textContent = this.currentRound;
        this.resetGameArea();
        const progress = this.totalRounds > 1
            ? (this.currentRound - 1) / (this.totalRounds - 1)
            : 0;
        const minimum = this.gameMode === 'challenge' ? 2000 - 1500 * progress : 1000;
        const maximum = this.gameMode === 'challenge' ? 5000 - 3000 * progress : 5000;
        const delay = minimum + Math.random() * (maximum - minimum);
        this.waitTimeout = setTimeout(() => this.showSignal(), delay);
    }

    resetGameArea() {
        this.isActive = false;
        this.startTime = null;
        this.gameArea.classList.remove('ready', 'early-tap');
        this.gameStatus.textContent = window.i18n?.t?.('game.waiting') || 'Wait…';
        this.timerDisplay.textContent = '';
    }

    showSignal() {
        this.gameArea.classList.add('ready');
        this.gameStatus.textContent = window.i18n?.t?.('game.go') || 'Tap!';
        // Start counting with the frame that shows the green, not before it.
        requestAnimationFrame(() => {
            this.startTime = performance.now();
            this.isActive = true;
        });
    }

    handleResponse() {
        if (!this.isActive) {
            if (this.startTime !== null) return;
            if (this.gameArea.classList.contains('early-tap') || this.gameArea.classList.contains('ready')) return;
            // An early tap has no time to record, so the same round starts again instead of being lost.
            clearTimeout(this.waitTimeout);
            this.gameArea.classList.add('early-tap');
            this.earlyTaps += 1;
            this.gameStatus.textContent = window.i18n?.t?.('game.tooEarly') || 'Too early';
            this.currentRound -= 1;
            setTimeout(() => this.nextRound(), 800);
            return;
        }
        const elapsed = Math.round(performance.now() - this.startTime);
        this.isActive = false;
        this.times.push(elapsed);
        this.gameStatus.textContent = `${elapsed}ms`;
        setTimeout(() => this.nextRound(), 650);
    }

    finishTest() {
        const show = () => {
            // Averages saved before 2026-12-26 were timed at the end of the press, so they are not compared with new ones.
            const key = `reaction-touch-average-${this.gameMode}`;
            try {
                this.previous = Number(localStorage.getItem(key)) || 0;
                localStorage.setItem(key, String(this.average(this.times)));
                localStorage.removeItem('reaction-last-average');
            } catch (_) {
                this.previous = 0;
            }
            this.renderResult();
            this.showScreen('result');
            this.configureRelatedLinks();
            this.track('reaction_test_complete', {
                content_type: 'browser_measurement',
            });
        };
        if (typeof GameAds !== 'undefined') GameAds.showInterstitial({ onComplete: show });
        else show();
    }

    average(values) {
        return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
    }

    renderResult() {
        const average = this.average(this.times);
        const t = (key, values = {}) => Object.entries(values).reduce(
            (text, [name, value]) => text.replace(`{${name}}`, value),
            window.i18n.t(`reading.${key}`),
        );
        this.averageTime.textContent = average;
        // 100 km/h is 1 / 36 of a meter per millisecond.
        document.getElementById('car-line').textContent = t('car', {
            m: (average / 36).toLocaleString(document.documentElement.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
        });
        const change = this.previous - average;
        document.getElementById('previous-line').textContent = !this.previous ? ''
            : t(Math.abs(change) < 5 ? 'prevSame' : change > 0 ? 'prevFaster' : 'prevSlower', { p: this.previous, d: Math.abs(change) });
        this.renderTimes();
        this.renderChallengeStats();

        const { lines, tip } = this.readTimes(t);
        document.getElementById('reading-lines').replaceChildren(...lines.map((line) => {
            const node = document.createElement('p');
            node.textContent = line;
            return node;
        }));
        document.getElementById('reading-tip').textContent = tip;
    }

    readTimes(t) {
        const sorted = [...this.times].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        const slowest = sorted[sorted.length - 1];
        const outlier = slowest > median * 1.4 && slowest - median > 80 && sorted[sorted.length - 2] <= median * 1.4;
        const kept = outlier ? this.times.filter((_, index) => index !== this.times.indexOf(slowest)) : this.times;
        const spread = Math.max(...kept) - Math.min(...kept);
        const half = Math.floor(kept.length / 2);
        const change = this.average(kept.slice(0, half)) - this.average(kept.slice(-half));
        const guesses = this.times.filter((time) => time < 100).length;
        const lines = [];
        if (outlier) lines.push(t('outlier', { n: this.times.indexOf(slowest) + 1, a: this.average(kept) }));
        else lines.push(t(spread <= 70 ? 'even' : 'wide', { d: spread }));
        lines.push(t(change >= 20 ? 'faster' : change <= -20 ? 'slower' : 'steady', { d: Math.abs(change) }));
        if (guesses) lines.push(t('antic', { n: guesses }));
        if (this.earlyTaps) lines.push(t('early', { n: this.earlyTaps }));
        const tip = guesses || this.earlyTaps ? 'tipEarly' : outlier ? 'tipOutlier' : change <= -20 ? 'tipSlower' : 'tipEven';
        return { lines, tip: t(tip) };
    }

    renderTimes() {
        const fastest = Math.min(...this.times);
        const slowest = Math.max(...this.times);
        this.timeList.innerHTML = this.times
            .map(
                (time, index) => `<div class="time-row">
                    <span class="time-round">${index + 1}</span>
                    <span class="time-bar"><span style="width:${Math.max(4, (time / slowest) * 100)}%"></span></span>
                    <strong>${time} ms</strong>
                    <span class="time-mark">${fastest === slowest ? '' : time === fastest ? window.i18n.t('reading.fastest') : time === slowest ? window.i18n.t('reading.slowest') : ''}</span>
                </div>`,
            )
            .join('');
    }

    renderChallengeStats() {
        const isChallenge = this.gameMode === 'challenge';
        this.challengeStats?.classList.toggle('hidden', !isChallenge);
        if (!isChallenge) return;
        this.challengeBest.textContent = `${Math.min(...this.times)}ms`;
        this.challengeWorst.textContent = `${Math.max(...this.times)}ms`;
        this.challengeConsistency.textContent = `${this.standardDeviation()}ms`;
    }

    standardDeviation() {
        const average = this.times.reduce((sum, value) => sum + value, 0) / this.times.length;
        return Math.round(
            Math.sqrt(
                this.times.reduce((sum, value) => sum + (value - average) ** 2, 0) /
                    this.times.length,
            ),
        );
    }

    async shareResult() {
        const average = Math.round(
            this.times.reduce((sum, value) => sum + value, 0) / this.times.length,
        );
        const text = window.i18n?.t?.('results.shareText', { avgTime: average, rounds: this.times.length }) ||
            `My average over ${this.times.length} rounds: ${average}ms`;
        const url = 'https://dopabrain.com/reaction-test/?lang=' + encodeURIComponent(window.i18n?.getCurrentLanguage?.() || 'en');
        if (navigator.share) {
            try {
                await navigator.share({
                    title: window.i18n?.t?.('results.shareTitle') || 'Reaction Time',
                    text,
                    url,
                });
                this.track('share', { method: 'web_share', content_type: 'reaction_test' });
                return;
            } catch (error) {
                if (error?.name === 'AbortError') return;
            }
        }
        if (await SaveShare.copy(`${text}\n${url}`)) {
            this.track('share', { method: 'clipboard', content_type: 'reaction_test' });
            this.shareButton.textContent = window.i18n.t('results.copiedToClipboard');
            setTimeout(() => {
                this.shareButton.textContent = window.i18n.t('results.shareButton');
            }, 2500);
        }
    }
}

function initSoundToggle() {
    const button = document.getElementById('sound-toggle');
    if (!button || !window.sfx) return;
    button.textContent = window.sfx.enabled ? '🔊' : '🔇';
    button.addEventListener('click', () => {
        window.sfx.toggle();
        button.textContent = window.sfx.enabled ? '🔊' : '🔇';
    });
}

document.addEventListener('DOMContentLoaded', () => {
    new ReactionTest();
    if (typeof GameAds !== 'undefined') GameAds.init();
    initSoundToggle();
});
