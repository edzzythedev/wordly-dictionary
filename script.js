// DOM Elements
const searchForm = document.getElementById('searchForm');
const wordInput = document.getElementById('wordInput');
const loadingIndicator = document.getElementById('loadingIndicator');
const errorMessage = document.getElementById('errorMessage');
const wordResults = document.getElementById('wordResults');
const savedWordsList = document.getElementById('savedWordsList');

// Application State
let savedWords = JSON.parse(localStorage.getItem('wordlySavedWords')) || [];
let currentWordData = null;

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    renderSavedWords();
    setupEventListeners();
});

function setupEventListeners() {
    searchForm.addEventListener('submit', handleSearch);
    savedWordsList.addEventListener('click', handleSavedWordsClick);
    wordInput.addEventListener('input', handleInputChange);
}

// Handle Search Form Submission
async function handleSearch(e) {
    e.preventDefault();
    
    const word = wordInput.value.trim();
    if (!word) {
        showError('Please enter a word to search');
        return;
    }
    
    showLoading();
    hideError();
    
    try {
        const data = await fetchWordData(word);
        currentWordData = data;
        displayResults(data);
    } catch (error) {
        showError(error.message);
        currentWordData = null;
    } finally {
        hideLoading();
    }
}

// Fetch Word Data from API
async function fetchWordData(word) {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
    
    if (!response.ok) {
        if (response.status === 404) {
            throw new Error(`No definitions found for "${word}"`);
        }
        throw new Error('Failed to fetch word data. Please try again later.');
    }
    
    const data = await response.json();
    if (!data || data.length === 0) {
        throw new Error(`No definitions found for "${word}"`);
    }
    
    return data;
}

// Display Search Results
function displayResults(data) {
    const wordData = data[0];
    const isSaved = savedWords.some(savedWord => savedWord.word === wordData.word);
    
    const resultsHTML = `
        <div class="word-card">
            <div class="word-header">
                <div>
                    <h2 class="word-title">${wordData.word}</h2>
                    ${wordData.phonetic ? `<p class="word-phonetic">${wordData.phonetic}</p>` : ''}
                </div>
                <div class="audio-controls">
                    ${wordData.phonetics && wordData.phonetics.some(p => p.audio) ? 
                        `<button class="audio-btn" onclick="playAudio('${getFirstAudioUrl(wordData.phonetics)}')" aria-label="Play pronunciation">
                            🔊
                        </button>` : 
                        '<button class="audio-btn" disabled aria-label="No audio available">🔇</button>'}
                </div>
            </div>
            
            <div class="meanings-section">
                ${wordData.meanings.map((meaning, index) => `
                    <div class="meaning-group">
                        <h3 class="part-of-speech">${meaning.partOfSpeech}</h3>
                        <ul class="definition-list">
                            ${meaning.definitions.map((def, defIndex) => `
                                <li class="definition-item">
                                    <p class="definition-text">${def.definition}</p>
                                    ${def.example ? `<p class="example-text">Example: "${def.example}"</p>` : ''}
                                </li>
                            `).join('')}
                        </ul>
                        
                        ${meaning.synonyms && meaning.synonyms.length > 0 ? `
                            <div class="synonyms">
                                <strong>Synonyms:</strong>
                                <div>
                                    ${meaning.synonyms.slice(0, 8).map(synonym => 
                                        `<span class="synonym-tag" onclick="searchWord('${synonym}')">${synonym}</span>`
                                    ).join('')}
                                </div>
                            </div>
                        ` : ''}
                        
                        ${meaning.antonyms && meaning.antonyms.length > 0 ? `
                            <div class="antonyms">
                                <strong>Antonyms:</strong>
                                <div>
                                    ${meaning.antonyms.slice(0, 8).map(antonym => 
                                        `<span class="antonym-tag" onclick="searchWord('${antonym}')">${antonym}</span>`
                                    ).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                `).join('')}
            </div>
            
            ${wordData.origin ? `
                <div class="word-origin">
                    <strong>Origin:</strong> ${wordData.origin}
                </div>
            ` : ''}
            
            <div class="word-actions">
                <button class="save-word-btn ${isSaved ? 'saved' : ''}" 
                        onclick="toggleSaveWord('${wordData.word}')" 
                        ${isSaved ? 'disabled' : ''}>
                    ${isSaved ? '✓ Saved' : '💾 Save Word'}
                </button>
                <button class="share-btn" onclick="shareWord('${wordData.word}')">
                    📤 Share
                </button>
            </div>
        </div>
    `;
    
    wordResults.innerHTML = resultsHTML;
}

// Get First Available Audio URL
function getFirstAudioUrl(phonetics) {
    for (const phonetic of phonetics) {
        if (phonetic.audio) {
            return phonetic.audio.startsWith('//') ? 
                `https:${phonetic.audio}` : phonetic.audio;
        }
    }
    return null;
}

// Play Audio Pronunciation
function playAudio(audioUrl) {
    if (!audioUrl) return;
    
    const audio = new Audio(audioUrl);
    audio.play().catch(error => {
        console.error('Audio playback failed:', error);
        showError('Audio playback failed. The audio file might be unavailable.');
    });
}

// Search for a Word (from synonym/antonym click)
function searchWord(word) {
    wordInput.value = word;
    handleSearch(new Event('submit'));
    // Scroll to search form
    searchForm.scrollIntoView({ behavior: 'smooth' });
}

// Toggle Save Word
function toggleSaveWord(word) {
    if (savedWords.some(savedWord => savedWord.word === word)) {
        return;
    }
    
    savedWords.push({ 
        word, 
        savedAt: new Date().toISOString(),
        data: currentWordData 
    });
    
    localStorage.setItem('wordlySavedWords', JSON.stringify(savedWords));
    renderSavedWords();
    
    // Update button state
    const saveBtn = document.querySelector('.save-word-btn');
    if (saveBtn) {
        saveBtn.textContent = '✓ Saved';
        saveBtn.classList.add('saved');
        saveBtn.disabled = true;
    }
    
    // Show success message
    showSuccessMessage(`"${word}" saved successfully!`);
}

// Remove Saved Word
function removeSavedWord(word) {
    savedWords = savedWords.filter(savedWord => savedWord.word !== word);
    localStorage.setItem('wordlySavedWords', JSON.stringify(savedWords));
    renderSavedWords();
    
    // Update button state if current word is displayed
    if (currentWordData && currentWordData[0].word === word) {
        const saveBtn = document.querySelector('.save-word-btn');
        if (saveBtn) {
            saveBtn.textContent = '💾 Save Word';
            saveBtn.classList.remove('saved');
            saveBtn.disabled = false;
        }
    }
    
    showSuccessMessage(`"${word}" removed from saved words`);
}

// Render Saved Words
function renderSavedWords() {
    if (savedWords.length === 0) {
        savedWordsList.innerHTML = '<div class="empty-state">No saved words yet. Start searching and saving your favorite words!</div>';
        return;
    }
    
    savedWordsList.innerHTML = savedWords.map(item => `
        <div class="saved-word-item">
            <span class="saved-word-text" onclick="searchWord('${item.word}')">${item.word}</span>
            <button class="remove-btn" onclick="removeSavedWord('${item.word}')" aria-label="Remove word">✕</button>
        </div>
    `).join('');
}

// Handle Saved Words Click Events
function handleSavedWordsClick(e) {
    if (e.target.classList.contains('remove-btn')) {
        e.stopPropagation();
        const wordItem = e.target.closest('.saved-word-item');
        const word = wordItem.querySelector('.saved-word-text').textContent;
        removeSavedWord(word);
    }
}

// Share Word
function shareWord(word) {
    const shareData = {
        title: `Wordly Dictionary - ${word}`,
        text: `Check out the definition of "${word}" on Wordly Dictionary!`,
        url: window.location.href
    };
    
    if (navigator.share) {
        navigator.share(shareData)
            .catch(err => console.log('Error sharing:', err));
    } else {
        // Fallback - copy to clipboard
        const text = `Check out the definition of "${word}" on Wordly Dictionary! ${window.location.href}`;
        navigator.clipboard.writeText(text)
            .then(() => showSuccessMessage('Link copied to clipboard!'))
            .catch(err => showError('Failed to copy link'));
    }
}

// Handle Input Change (for autocomplete suggestions)
function handleInputChange(e) {
    const value = e.target.value.trim();
    if (value.length > 2) {
        // Could implement autocomplete here
        console.log('Fetching suggestions for:', value);
    }
}

// UI Helper Functions
function showLoading() {
    loadingIndicator.classList.remove('hidden');
    loadingIndicator.setAttribute('aria-hidden', 'false');
    wordResults.innerHTML = '';
}

function hideLoading() {
    loadingIndicator.classList.add('hidden');
    loadingIndicator.setAttribute('aria-hidden', 'true');
}

function showError(message) {
    errorMessage.innerHTML = `
        <strong>Error:</strong> ${message}
        <br><small>Please try again with a different word.</small>
    `;
    errorMessage.classList.remove('hidden');
    errorMessage.setAttribute('aria-hidden', 'false');
    wordResults.innerHTML = '';
}

function hideError() {
    errorMessage.classList.add('hidden');
    errorMessage.setAttribute('aria-hidden', 'true');
}

function showSuccessMessage(message) {
    // Create a temporary success message
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message';
    successDiv.textContent = message;
    successDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background-color: var(--success-color);
        color: white;
        padding: 15px 20px;
        border-radius: var(--border-radius);
        box-shadow: var(--box-shadow);
        z-index: 1000;
        animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(successDiv);
    
    // Remove after 3 seconds
    setTimeout(() => {
        successDiv.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            document.body.removeChild(successDiv);
        }, 300);
    }, 3000);
}

// Add slide animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + K to focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        wordInput.focus();
    }
    
    // Escape to clear search
    if (e.key === 'Escape') {
        wordInput.value = '';
        wordInput.blur();
    }
});

// Initialize app with a random word
window.addEventListener('load', () => {
    const randomWords = ['hello', 'computer', 'javascript', 'learning', 'dictionary'];
    const randomWord = randomWords[Math.floor(Math.random() * randomWords.length)];
    wordInput.placeholder = `Try searching for "${randomWord}"`;
});