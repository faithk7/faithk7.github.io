const CONFIG = {
    FETCH_TIMEOUT_MS: 2500,
    ANIMATION_DELAY_MS: 25,
    FADE_IN_DURATION: '0.5s'
};

const VPN_CONFIG = {
    DISMISS_KEY: 'collect_vpn_notice_dismissed',
    SESSION_CACHE_KEY: 'collect_vpn_check_result',
    API_URL: 'https://ipapi.co/json/',
    TARGET_COUNTRY_CODE: 'CN',
    TARGET_COUNTRY_NAME: 'china'
};

function showUserError(message) {
    const container = document.querySelector('.c-collection-tile-container');
    if (!container) return;
    
    const errorDiv = document.createElement('div');
    errorDiv.style.padding = '20px';
    errorDiv.style.textAlign = 'center';
    errorDiv.style.color = '#ff6b6b';
    errorDiv.textContent = message;
    container.appendChild(errorDiv);
}

document.addEventListener("DOMContentLoaded", function () {
    const collectionNav = document.querySelector('.c-collection-nav-container');
    const collectionTiles = document.querySelector('.c-collection-tile-container');
    const navItems = collectionNav ? collectionNav.querySelectorAll('.o-collection-nav-icon') : null;
    const sections = document.querySelectorAll('.c-collection-section');
    const items = document.querySelectorAll('.o-collection-item');

    // Null checks for required elements
    if (!collectionNav || !collectionTiles) {
        console.error('[collect] Required container elements not found');
        return;
    }

    // Initialize pre-rendered items: click/keyboard behavior
    items.forEach((itemElement) => {

        const activateItem = (e) => {
            e.preventDefault();
            const type = itemElement.dataset.type || 'video';
            const url = itemElement.getAttribute('href');
            if (type === 'audio') {
                renderAudioPlayer(url);
            } else {
                showVideoPopup(url);
            }
        };

        // Mouse click event
        itemElement.addEventListener('click', activateItem);

        // Keyboard event (Enter or Space)
        itemElement.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                activateItem(e);
            }
        });
    });

    const setActiveSection = (sectionName, animate = false) => {
        if (!sections || sections.length === 0) return;
        if (collectionTiles) {
            collectionTiles.classList.toggle('is-stage-active', sectionName === 'stage');
        }
        sections.forEach(section => {
            if (section.dataset.section === sectionName) {
                section.classList.toggle('is-switching', animate);
                section.classList.add('active');
            } else {
                section.classList.remove('active');
            }
        });
    };

    if (navItems) {
        navItems.forEach(navItem => {
            const sectionName = navItem.dataset.section || navItem.dataset.fileName;

            const selectNavItem = () => {
                document.querySelectorAll('.o-collection-nav-icon').forEach(item => {
                    item.classList.remove('selected');
                    item.setAttribute('aria-pressed', 'false');
                });
                navItem.classList.add('selected');
                navItem.setAttribute('aria-pressed', 'true');
                if (sectionName) {
                    setActiveSection(sectionName, true);
                }
            };

            navItem.addEventListener('click', selectNavItem);

            navItem.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectNavItem();
                }
            });
        });

        let defaultNav = document.querySelector('.o-collection-nav-icon.selected');
        if (!defaultNav && navItems.length > 0) {
            defaultNav = navItems[0];
        }
        if (defaultNav) {
            const defaultSection = defaultNav.dataset.section || defaultNav.dataset.fileName;
            defaultNav.setAttribute('aria-pressed', 'true');
            if (defaultSection) {
                setActiveSection(defaultSection);
            }
        }
    }

    function renderAudioPlayer(musicUrl) {
        const audioPlayerContainer = document.createElement('div');
        audioPlayerContainer.id = 'audioPlayerContainer';
        audioPlayerContainer.innerHTML = `
            <div class="meta-info">
                <h3>Dominant Color</h3>
                <div class="dominant-color-box" id="dominantColorBox"></div>
            </div>
            <div class="player-container" id="playerContainer">
                <img id="coverImage" class="cover-img" src="" alt="Cover Image" style="display: none;">
                <div class="audio-controls">
                    <audio id="audioPlayer" controls style="width: 100%;"></audio>
                </div>
            </div>
        `;

        const imageCanvas = document.createElement('canvas');
        imageCanvas.id = 'imageCanvas';
        imageCanvas.style.display = 'none';
        document.body.appendChild(imageCanvas);
        document.body.appendChild(audioPlayerContainer);

        const audioPlayer = document.getElementById('audioPlayer');
        const coverImage = document.getElementById('coverImage');
        const playerContainer = document.getElementById('playerContainer');
        const dominantColorBox = document.getElementById('dominantColorBox');
        const ctx = imageCanvas.getContext('2d');

        audioPlayer.src = musicUrl;
        playerContainer.style.display = 'flex';

        fetch(musicUrl)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.blob();
            })
            .then(blob => {
                jsmediatags.read(blob, {
                    onSuccess: function (tag) {
                        const tags = tag.tags;

                        if (tags.picture) {
                            const picture = tags.picture;
                            const base64String = picture.data.reduce((acc, byte) => acc + String.fromCharCode(byte), '');
                            const base64Data = btoa(base64String);
                            const imageUrl = `data:${picture.format};base64,${base64Data}`;

                            coverImage.src = imageUrl;
                            coverImage.style.display = 'block';

                            coverImage.onload = function () {
                                extractDominantColor(coverImage);
                            };
                        } else {
                            coverImage.style.display = 'none';
                        }
                    },
                    onError: function (error) {
                        console.warn('[collect] Error reading audio metadata:', error);
                        coverImage.style.display = 'none';
                    }

                });
            })
            .catch(error => {
                console.error('[collect] Failed to fetch audio file:', error);
            });

        /**
         */
        function extractDominantColor(img) {
            const maxDimension = 100;
            const scaleFactor = Math.min(maxDimension / img.width, maxDimension / img.height);
            const scaledWidth = Math.floor(img.width * scaleFactor);
            const scaledHeight = Math.floor(img.height * scaleFactor);
            
            imageCanvas.width = scaledWidth;
            imageCanvas.height = scaledHeight;

            ctx.drawImage(img, 0, 0, scaledWidth, scaledHeight);

            const imageData = ctx.getImageData(0, 0, scaledWidth, scaledHeight);
            const data = imageData.data;

            let r = 0, g = 0, b = 0;
            const sampleRate = 5;
            let sampledPixels = 0;

            for (let i = 0; i < data.length; i += 4 * sampleRate) {
                r += data[i];
                g += data[i + 1];
                b += data[i + 2];
                sampledPixels++;
            }

            r = Math.floor(r / sampledPixels);
            g = Math.floor(g / sampledPixels);
            b = Math.floor(b / sampledPixels);

            const dominantColor = `rgb(${r}, ${g}, ${b})`;

            dominantColorBox.style.backgroundColor = dominantColor;

            const lighterColor = `rgb(${Math.min(r + 40, 255)}, ${Math.min(g + 40, 255)}, ${Math.min(b + 40, 255)})`;
            const darkerColor = `rgb(${Math.max(r - 40, 0)}, ${Math.max(g - 40, 0)}, ${Math.max(b - 40, 0)})`;
            playerContainer.style.background = `linear-gradient(to right, ${lighterColor}, ${darkerColor})`;
        }
    }

    function showVideoPopup(videoUrl) {
        const previousFocus = document.activeElement;
        const apiUrl = new URL(videoUrl, window.location.href);
        apiUrl.searchParams.set('enablejsapi', '1');
        apiUrl.searchParams.set('origin', window.location.origin);
        const playerOrigin = apiUrl.origin;
        let lastKnownTime = 0;
        
        const iframe = document.createElement('iframe');
        iframe.allowFullscreen = true;
        iframe.src = apiUrl.toString();
        iframe.loading = "eager";
        iframe.className = 'c-video-popup-iframe';
        iframe.setAttribute('title', 'Video player');

        const overlay = document.createElement('div');
        overlay.className = 'c-video-popup-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-label', 'Video popup');
        overlay.setAttribute('aria-modal', 'true');
        overlay.tabIndex = -1;

        const postPlayerMessage = (payload) => {
            if (!iframe.contentWindow) return;
            iframe.contentWindow.postMessage(JSON.stringify(payload), playerOrigin);
        };

        const handleSeek = (delta) => {
            const nextTime = Math.max(0, lastKnownTime + delta);
            lastKnownTime = nextTime;
            postPlayerMessage({
                event: 'command',
                func: 'seekTo',
                args: [nextTime, true]
            });
        };

        const ytMsgHandler = (e) => {
            if (e.origin !== playerOrigin || e.source !== iframe.contentWindow) return;

            let data = e.data;
            if (typeof data !== 'string') return;

            try {
                data = JSON.parse(data);
            } catch (_) {
                return;
            }

            if (data && data.info && typeof data.info.currentTime === 'number') {
                lastKnownTime = data.info.currentTime;
            }
        };

        iframe.addEventListener('load', () => {
            postPlayerMessage({ event: 'listening', id: 1 });
            postPlayerMessage({ event: 'command', func: 'addEventListener', args: ['onStateChange'] });
        });

        const closePopup = () => {
            if (iframe.parentNode) document.body.removeChild(iframe);
            if (overlay.parentNode) document.body.removeChild(overlay);
            if (previousFocus) previousFocus.focus();
            window.removeEventListener('message', ytMsgHandler);
            document.removeEventListener('keydown', handleKeydown, true);
            window.removeEventListener('keydown', handleKeydown, true);
            window.removeEventListener('blur', handleWindowBlur, true);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };

        overlay.addEventListener('click', closePopup);

        let wasInFullscreen = false;

        const handleKeydown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closePopup();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                e.stopPropagation();
                handleSeek(-5);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                e.stopPropagation();
                handleSeek(5);
            }
        };

        // When iframe steals keyboard focus (cross-origin, so ESC would be swallowed),
        // reclaim focus on the overlay so ESC always works in the parent page.
        const handleWindowBlur = () => {
            setTimeout(() => {
                if (overlay.parentNode && !document.fullscreenElement) overlay.focus();
            }, 0);
        };

        const handleFullscreenChange = () => {
            const isFullscreen = !!document.fullscreenElement;
            if (wasInFullscreen && !isFullscreen) {
                setTimeout(closePopup, 100);
            }
            wasInFullscreen = isFullscreen;
        };

        window.addEventListener('message', ytMsgHandler);
        document.addEventListener('keydown', handleKeydown, true);
        window.addEventListener('keydown', handleKeydown, true);
        window.addEventListener('blur', handleWindowBlur, true);
        document.addEventListener('fullscreenchange', handleFullscreenChange);

        document.body.appendChild(overlay);
        document.body.appendChild(iframe);

        overlay.focus();
    }

    (function checkAndSuggestVpnForChina() {
        if (localStorage.getItem(VPN_CONFIG.DISMISS_KEY) === '1') return;

        const cachedResult = sessionStorage.getItem(VPN_CONFIG.SESSION_CACHE_KEY);
        if (cachedResult === 'CN') {
            renderVpnWarning();
            return;
        } else if (cachedResult === 'OTHER') {
            return;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CONFIG.FETCH_TIMEOUT_MS);
        
        fetch(VPN_CONFIG.API_URL, { signal: controller.signal })
            .then(res => res.ok ? res.json() : Promise.reject(new Error('ipapi.co non-OK')))
            .then(data => {
                clearTimeout(timeoutId);
                const countryCode = String((data && (data.country || data.country_code || data.countryCode)) || '').toUpperCase();
                const countryName = String((data && (data.country_name || data.countryName)) || '').toLowerCase();
                
                if (countryCode === VPN_CONFIG.TARGET_COUNTRY_CODE || countryName === VPN_CONFIG.TARGET_COUNTRY_NAME) {
                    sessionStorage.setItem(VPN_CONFIG.SESSION_CACHE_KEY, 'CN');
                    renderVpnWarning();
                } else {
                    sessionStorage.setItem(VPN_CONFIG.SESSION_CACHE_KEY, 'OTHER');
                }
            })
            .catch((err) => {
                try { console.warn('[collect] VPN check failed', (err && (err.name || err.message)) || err); } catch (_) { }
            });

        function renderVpnWarning() {
            const banner = document.createElement('div');
            banner.className = 'c-vpn-banner';
            banner.setAttribute('role', 'status');

            const icon = document.createElement('span');
            icon.textContent = '⚠️';
            icon.setAttribute('aria-hidden', 'true');

            const text = document.createElement('div');
            text.className = 'c-vpn-banner-text';
            text.textContent = 'Media may require VPN/Proxy to load properly.';

            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'c-vpn-banner-close';
            closeBtn.textContent = '×';
            closeBtn.setAttribute('aria-label', 'Dismiss VPN notice');
            closeBtn.addEventListener('click', () => {
                localStorage.setItem(VPN_CONFIG.DISMISS_KEY, '1');
                if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
                document.body.style.paddingTop = '';
                document.documentElement.style.removeProperty('--vpn-h');
            });

            banner.appendChild(icon);
            banner.appendChild(text);
            banner.appendChild(closeBtn);
            document.body.appendChild(banner);

            const currentPaddingTop = parseInt(getComputedStyle(document.body).paddingTop || '0', 10) || 0;
            document.body.style.paddingTop = (currentPaddingTop + banner.offsetHeight) + 'px';
            document.documentElement.style.setProperty('--vpn-h', banner.offsetHeight + 'px');

            try {
                const titleEl = document.querySelector('.o-collection-title');
                if (titleEl && !titleEl.querySelector('.vpn-hint-icon')) {
                    const hint = document.createElement('span');
                    hint.className = 'vpn-hint-icon';
                    hint.title = 'VPN recommended in China for media accessibility';
                    titleEl.appendChild(hint);
                }
            } catch (_) { }
        }
    })();
});
