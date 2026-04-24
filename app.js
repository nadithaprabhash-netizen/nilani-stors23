// NEW NILANI STORES - App Logic (Vanilla JS)

// --- State Management ---
const DB_KEY = 'nilani_store_db';

let db = {
    inventory: [],
    bills: [],
    credit: [],
    purchases: [],
    cart: [], // temporary state
    settings: {
        shopName: "NEW NILANI STORES",
        currency: "Rs",
        themes: {} // Stores view-specific theme settings
    }
};

// --- Firebase Config & Setup ---
// 1. Go to https://console.firebase.google.com/
// 2. Create a project and add a Web App
// 3. Paste your config object below:
const firebaseConfig = {
    apiKey: "AIzaSyCfAPQshpO5Mj2Ll3fjdUWf1ZpuRs6F9BE",
    authDomain: "shop-3c4da.firebaseapp.com",
    projectId: "shop-3c4da",
    storageBucket: "shop-3c4da.firebasestorage.app",
    messagingSenderId: "473764355006",
    appId: "1:473764355006:web:e3573aa43cefe45a47f7ef"
};

let auth, firestore, isFirebaseEnabled = false, currentUser = null;
let currentPosFocusIndex = -1;
let selectedPosItem = null;
let currentCategory = 'All';

async function loadData() {
    updateSyncStatus('syncing');
    const data = localStorage.getItem(DB_KEY);
    if (data) db = { ...db, ...JSON.parse(data) };

    if (isFirebaseEnabled && currentUser) {
        try {
            const docSnap = await firestore.collection('users').doc(currentUser.uid).get();
            if (docSnap.exists) {
                db = { ...db, ...docSnap.data() };
                localStorage.setItem(DB_KEY, JSON.stringify(db));
                updateSyncStatus('online');
            }
        } catch (e) {
            console.error("Cloud load error:", e);
            updateSyncStatus('offline');
        }
    } else {
        updateSyncStatus('offline');
    }
    
    applyTheme('dashboard-view');
}

async function saveData() {
    const { cart, ...dataToSave } = db;
    localStorage.setItem(DB_KEY, JSON.stringify(dataToSave));

    if (isFirebaseEnabled && currentUser) {
        updateSyncStatus('syncing');
        try {
            await firestore.collection('users').doc(currentUser.uid).set(dataToSave);
            updateSyncStatus('online');
        } catch (e) {
            console.error("Cloud save error:", e);
            updateSyncStatus('offline');
        }
    }
}

function updateSyncStatus(state) {
    const indicator = document.getElementById('sync-status');
    if (!indicator) return;

    const icon = indicator.querySelector('i');
    const text = indicator.querySelector('span');

    indicator.classList.remove('online', 'syncing', 'offline');

    if (!isFirebaseEnabled || !currentUser) {
        indicator.classList.add('offline');
        text.textContent = 'Offline';
        icon.setAttribute('data-lucide', 'cloud-off');
    } else if (state === 'syncing') {
        indicator.classList.add('syncing');
        text.textContent = 'Syncing...';
        icon.setAttribute('data-lucide', 'refresh-cw');
    } else {
        indicator.classList.add('online');
        text.textContent = 'Cloud Active';
        icon.setAttribute('data-lucide', 'cloud');
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

function renderAll() {
    renderDashboard();
    renderInventory();
    renderPOS();
    renderCredit();
    renderPurchases();
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initFirebase();
    setupNavigation();
    setupModals();
    setupVoiceTyping();
    setupEventListeners();
    updateTime();
    setInterval(updateTime, 1000);
    if (window.lucide) {
        lucide.createIcons();
    }
});

function initFirebase() {
    if (!window.firebase || firebaseConfig.apiKey === "YOUR_API_KEY") {
        console.warn("Firebase not configured. Using local storage fallback.");
        setupLocalLogin();
        return;
    }
    try {
        firebase.initializeApp(firebaseConfig);
        auth = firebase.auth();
        firestore = firebase.firestore();
        isFirebaseEnabled = true;
        setupFirebaseAuth();
    } catch (e) {
        console.error("Firebase init failed:", e);
        setupLocalLogin();
    }
}

function setupLocalLogin() {
    let isSignUpMode = false;
    const loginScreen = document.getElementById('login-screen');
    const authPassword = document.getElementById('auth-password');
    const btnAuthSubmit = document.getElementById('btn-auth-submit');
    const authError = document.getElementById('auth-error');
    const switchModeBtn = document.getElementById('auth-switch-mode');
    
    document.getElementById('auth-subtitle').textContent = "Firebase not configured. Using local account only.";
    document.getElementById('auth-email').closest('.form-group').style.display = 'none';

    switchModeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        isSignUpMode = !isSignUpMode;
        document.getElementById('auth-title').textContent = isSignUpMode ? "Sign Up" : "Sign In";
        btnAuthSubmit.textContent = isSignUpMode ? "Create Password" : "Sign In";
        document.getElementById('auth-switch-text').textContent = isSignUpMode ? "Already have a password?" : "Don't have a password?";
        switchModeBtn.textContent = isSignUpMode ? "Sign In" : "Sign Up";
        authError.style.display = 'none';
        
        if(isSignUpMode) {
            document.getElementById('auth-subtitle').textContent = "Create a new local password. This will replace the old one.";
        } else {
            document.getElementById('auth-subtitle').textContent = "Firebase not configured. Using local account only.";
        }
    });

    btnAuthSubmit.addEventListener('click', async () => {
        if (isSignUpMode) {
            if(authPassword.value.length < 4) {
                authError.textContent = "Password must be at least 4 characters.";
                authError.style.display = 'block';
                return;
            }
            localStorage.setItem('store_pass', authPassword.value);
            alert("New password created successfully!");
            loginScreen.classList.remove('active');
            await loadData();
            renderAll();
        } else {
            const savedPass = localStorage.getItem('store_pass') || 'admin123';
            if (authPassword.value === savedPass) {
                loginScreen.classList.remove('active');
                await loadData();
                renderAll();
            } else {
                authError.textContent = "Incorrect password.";
                authError.style.display = 'block';
            }
        }
    });

    document.getElementById('btn-sign-out').addEventListener('click', () => {
        location.reload();
    });
}

function setupFirebaseAuth() {
    let isSignUpMode = false;
    const loginScreen = document.getElementById('login-screen');
    const authEmail = document.getElementById('auth-email');
    const authPassword = document.getElementById('auth-password');
    const btnAuthSubmit = document.getElementById('btn-auth-submit');
    const authError = document.getElementById('auth-error');
    const switchModeBtn = document.getElementById('auth-switch-mode');
    
    switchModeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        isSignUpMode = !isSignUpMode;
        document.getElementById('auth-title').textContent = isSignUpMode ? "Sign Up" : "Sign In";
        btnAuthSubmit.textContent = isSignUpMode ? "Create Account" : "Sign In";
        document.getElementById('auth-switch-text').textContent = isSignUpMode ? "Already have an account?" : "Don't have an account?";
        switchModeBtn.textContent = isSignUpMode ? "Sign In" : "Sign Up";
        authError.style.display = 'none';
    });

    auth.onAuthStateChanged(async (user) => {
        if (user) {
            currentUser = user;
            loginScreen.classList.remove('active');
            await loadData();
            renderAll();
        } else {
            currentUser = null;
            loginScreen.classList.add('active');
        }
    });

    btnAuthSubmit.addEventListener('click', async () => {
        authError.style.display = 'none';
        try {
            if (isSignUpMode) {
                await auth.createUserWithEmailAndPassword(authEmail.value, authPassword.value);
            } else {
                await auth.signInWithEmailAndPassword(authEmail.value, authPassword.value);
            }
        } catch (error) {
            authError.textContent = error.message;
            authError.style.display = 'block';
        }
    });
    
    document.getElementById('btn-sign-out').addEventListener('click', () => {
        auth.signOut();
    });
}

function setupVoiceTyping() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micBtn = document.getElementById('btn-mic-item-name');
    const nameInput = document.getElementById('item-name');

    if (SpeechRecognition && micBtn) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'si-LK';

        micBtn.addEventListener('click', () => {
            micBtn.style.color = 'var(--danger)';
            recognition.start();
        });

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            nameInput.value = transcript.replace(/[.,]$/, '');
            micBtn.style.color = '';
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error', event.error);
            micBtn.style.color = '';
            if(event.error !== 'no-speech') {
                alert('Voice typing error: ' + event.error);
            }
        };

        recognition.onend = () => {
            micBtn.style.color = '';
        };
    } else if (micBtn) {
        micBtn.style.display = 'none';
        console.warn('Speech Recognition API not supported in this browser.');
    }
}

function updateTime() {
    const now = new Date();
    document.getElementById('current-time').textContent = now.toLocaleString();
}

// --- Navigation ---
function setupNavigation() {
    const navLinks = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('page-title');
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.querySelector('.sidebar');

    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const viewId = this.getAttribute('data-target');
        
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            this.classList.add('active');
            
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
            const targetView = document.getElementById(viewId);
            if (targetView) {
                targetView.classList.add('active-view');
                document.getElementById('page-title').textContent = this.querySelector('span').textContent;
                
                // Apply View-Specific Theme
                applyTheme(viewId);
            }
            
            if (window.innerWidth <= 768) {
                sidebar.classList.remove('open');
            }

            // Render specific view
            if (viewId === 'dashboard-view') renderDashboard();
            if (viewId === 'inventory-view') renderInventory();
            if (viewId === 'pos-view') renderPOS();
            if (viewId === 'credit-view') renderCredit();
            if (viewId === 'purchases-view') renderPurchases();
        });
    });

    // Keyboard Navigation for Sidebar & POS
    document.addEventListener('keydown', (e) => {
        const isPosActive = document.getElementById('pos-view').classList.contains('active-view');
        const isModalOpen = document.getElementById('modal-overlay').classList.contains('show');
        
        // POS Keyboard Workflow
        if (isPosActive && !isModalOpen) {
            const productCards = Array.from(document.querySelectorAll('#pos-product-grid .product-card'));
            const posSearch = document.getElementById('pos-search');

            if (productCards.length > 0 && ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Enter'].includes(e.key)) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (document.activeElement === posSearch) {
                        currentPosFocusIndex = 0;
                        posSearch.blur();
                    } else if (currentPosFocusIndex < productCards.length - 1) {
                        currentPosFocusIndex++;
                    }
                    updatePosFocus();
                    return;
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (currentPosFocusIndex > 0) {
                        currentPosFocusIndex--;
                        updatePosFocus();
                    } else if (currentPosFocusIndex === 0) {
                        currentPosFocusIndex = -1;
                        updatePosFocus();
                        posSearch.focus();
                    }
                    return;
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    if (currentPosFocusIndex > -1 && currentPosFocusIndex < productCards.length - 1) {
                        currentPosFocusIndex++;
                        updatePosFocus();
                    }
                    return;
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    if (currentPosFocusIndex > 0) {
                        currentPosFocusIndex--;
                        updatePosFocus();
                    }
                    return;
                } else if (e.key === 'Enter') {
                    if (currentPosFocusIndex > -1) {
                        e.preventDefault();
                        productCards[currentPosFocusIndex].click();
                    }
                    return;
                }
            }
        }

        // Ignore Sidebar nav if user is typing in an input, textarea, or select
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
            return;
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); // Prevent page scrolling
            const navLinksArray = Array.from(navLinks);
            const activeIndex = navLinksArray.findIndex(link => link.classList.contains('active'));
            
            let newIndex = activeIndex;
            if (e.key === 'ArrowDown') {
                newIndex = (activeIndex + 1) % navLinksArray.length;
            } else if (e.key === 'ArrowUp') {
                newIndex = (activeIndex - 1 + navLinksArray.length) % navLinksArray.length;
            }

            if (newIndex !== activeIndex) {
                navLinksArray[newIndex].click();
                navLinksArray[newIndex].focus();
            }
        }
    });

    menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });
}

function applyTheme(viewId) {
    const mainContent = document.querySelector('.main-content');
    if (!mainContent) return;

    const theme = db.settings.themes[viewId] || { bg: '', accent: '', blur: 0 };
    
    // Background Image
    if (theme.bg) {
        mainContent.style.setProperty('--view-bg-image', `url('${theme.bg}')`);
    } else {
        mainContent.style.setProperty('--view-bg-image', 'var(--view-bg-default)');
    }
    
    // Background Blur
    mainContent.style.setProperty('--view-bg-blur', `${theme.blur || 0}px`);
    
    // Accent Color (Updating primary variable for this view context)
    if (theme.accent) {
        mainContent.style.setProperty('--primary', theme.accent);
    } else {
        mainContent.style.setProperty('--primary', '#10b981'); // Default Emerald
    }

    // Sidebar Theme
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        if (theme.sideBg) {
            sidebar.style.setProperty('--side-bg', theme.sideBg);
        } else {
            sidebar.style.setProperty('--side-bg', '#1e293b'); // Default Slate 800
        }
        
        if (theme.sideText) {
            sidebar.style.setProperty('--side-text', theme.sideText);
            // Also update link colors explicitly if needed
            document.querySelectorAll('.nav-item').forEach(item => {
                if (!item.classList.contains('active')) {
                    item.style.color = theme.sideText;
                }
            });
        } else {
            sidebar.style.setProperty('--side-text', '#94a3b8'); // Default Slate 400
            document.querySelectorAll('.nav-item').forEach(item => {
                if (!item.classList.contains('active')) {
                    item.style.color = '';
                }
            });
        }
    }
}

function openThemeModal() {
    const activeView = document.querySelector('.view.active-view');
    if (!activeView) return;
    
    const viewId = activeView.id;
    const viewName = document.querySelector(`.nav-item[data-target="${viewId}"] span`).textContent;
    document.getElementById('theme-view-name').textContent = viewName;
    
    const theme = db.settings.themes[viewId] || { bg: '', accent: '#10b981', blur: 0, sideBg: '#1e293b', sideText: '#94a3b8' };
    document.getElementById('theme-bg-url').value = theme.bg || '';
    document.getElementById('theme-accent').value = theme.accent || '#10b981';
    document.getElementById('theme-blur').value = theme.blur || 0;
    document.getElementById('theme-side-bg').value = theme.sideBg || '#1e293b';
    document.getElementById('theme-side-text').value = theme.sideText || '#94a3b8';
    document.getElementById('theme-apply-all').checked = false;
    
    openModal('theme-modal');
}

function saveTheme() {
    const activeView = document.querySelector('.view.active-view');
    if (!activeView) return;
    
    const viewId = activeView.id;
    const bg = document.getElementById('theme-bg-url').value.trim();
    const accent = document.getElementById('theme-accent').value;
    const blur = document.getElementById('theme-blur').value;
    const sideBg = document.getElementById('theme-side-bg').value;
    const sideText = document.getElementById('theme-side-text').value;
    const applyAll = document.getElementById('theme-apply-all').checked;
    
    const themeSettings = { bg, accent, blur, sideBg, sideText };
    
    if (applyAll) {
        document.querySelectorAll('.view').forEach(v => {
            db.settings.themes[v.id] = { ...themeSettings };
        });
    } else {
        db.settings.themes[viewId] = themeSettings;
    }
    
    saveData();
    applyTheme(viewId);
    closeModal('theme-modal');
}

function resetTheme() {
    const activeView = document.querySelector('.view.active-view');
    if (!activeView) return;
    
    delete db.settings.themes[activeView.id];
    saveData();
    applyTheme(activeView.id);
    closeModal('theme-modal');
}

// --- Modals ---
function setupModals() {
    const overlay = document.getElementById('modal-overlay');
    const closeBtns = document.querySelectorAll('.close-modal');

    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.classList.remove('show'));
            overlay.classList.remove('show');
        });
    });

    overlay.addEventListener('click', () => {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('show'));
        overlay.classList.remove('show');
    });

    // Open Modals
    document.getElementById('btn-add-item').addEventListener('click', () => {
        document.getElementById('item-form').reset();
        document.getElementById('item-id').value = '';
        document.getElementById('item-modal-title').textContent = 'Add New Item';
        openModal('item-modal');
    });

    document.getElementById('btn-add-credit').addEventListener('click', () => {
        document.getElementById('credit-form').reset();
        document.getElementById('credit-id').value = '';
        document.getElementById('credit-date').valueAsDate = new Date();
        document.getElementById('credit-modal-title').textContent = 'Add Credit Record';
        openModal('credit-modal');
    });

    document.getElementById('btn-add-purchase').addEventListener('click', () => {
        document.getElementById('purchase-form').reset();
        document.getElementById('purchase-id').value = '';
        document.getElementById('purchase-date').valueAsDate = new Date();
        document.getElementById('purchase-modal-title').textContent = 'Add Purchase Record';
        openModal('purchase-modal');
    });

    // Theme Settings
    document.getElementById('btn-theme-settings').addEventListener('click', openThemeModal);
    document.getElementById('theme-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveTheme();
    });
    document.getElementById('btn-reset-theme').addEventListener('click', resetTheme);

    // Nilani AI Assistant
    const aiBtn = document.getElementById('ai-button');
    const aiPanel = document.getElementById('ai-panel');
    const closeAi = document.getElementById('close-ai');
    const aiInput = document.getElementById('ai-input');
    const sendAi = document.getElementById('send-ai');

    if (aiBtn)    aiBtn.addEventListener('click', () => aiPanel.classList.toggle('active'));
    if (closeAi)  closeAi.addEventListener('click', () => aiPanel.classList.remove('active'));
    if (aiInput)  aiInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendAIMessage(); });
    if (sendAi)   sendAi.addEventListener('click', sendAIMessage);
}

function openModal(id) {
    document.getElementById('modal-overlay').classList.add('show');
    document.getElementById(id).classList.add('show');
}

function closeModal(id) {
    document.getElementById('modal-overlay').classList.remove('show');
    document.getElementById(id).classList.remove('show');
}

// --- Event Listeners (Forms & Actions) ---
function setupEventListeners() {
    // Inventory
    document.getElementById('item-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveItem();
    });
    document.getElementById('inventory-search').addEventListener('input', (e) => renderInventory(e.target.value));

    // Credit
    document.getElementById('credit-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveCredit();
    });
    document.getElementById('credit-search').addEventListener('input', (e) => renderCredit(e.target.value));

    // Purchases
    document.getElementById('purchase-form').addEventListener('submit', (e) => {
        e.preventDefault();
        savePurchase();
    });
    document.getElementById('purchase-search').addEventListener('input', (e) => renderPurchases(e.target.value));

    // POS
    document.getElementById('pos-search').addEventListener('input', (e) => renderPOS(e.target.value));
    document.getElementById('pos-search').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const query = e.target.value.trim();
            if (!query) return;
            
            // Check for exact barcode match
            const exactMatch = db.inventory.find(item => item.barcode === query);
            if (exactMatch) {
                e.preventDefault();
                openQtyModal(exactMatch);
                e.target.value = ''; // clear search
            }
        }
    });
    
    document.getElementById('btn-clear-cart').addEventListener('click', clearCart);
    document.getElementById('btn-checkout').addEventListener('click', checkout);
    
    document.getElementById('qty-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const qtyToAdd = parseFloat(document.getElementById('qty-input').value);
        if (selectedPosItem && qtyToAdd > 0) {
            addQtyToCart(selectedPosItem, qtyToAdd);
            closeModal('qty-modal');
            const posSearch = document.getElementById('pos-search');
            posSearch.value = '';
            posSearch.focus();
        }
    });

    // Backup & Restore
    document.getElementById('btn-export-data').addEventListener('click', () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db));
        const dlAnchorElem = document.createElement('a');
        dlAnchorElem.setAttribute("href", dataStr);
        dlAnchorElem.setAttribute("download", `nilani_stores_backup_${new Date().toISOString().split('T')[0]}.json`);
        dlAnchorElem.click();
    });

    document.getElementById('file-import-data').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const importedData = JSON.parse(event.target.result);
                if (importedData && typeof importedData === 'object') {
                    db = { ...db, ...importedData };
                    await saveData();
                    renderAll();
                    alert("Data restored successfully!");
                    e.target.value = ''; // reset file input
                }
            } catch (error) {
                alert("Invalid backup file!");
                console.error(error);
            }
        };
        reader.readAsText(file);
    });
}

// --- Utils ---
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatMoney(amount) {
    return 'Rs ' + parseFloat(amount).toFixed(2);
}

// --- Dashboard View ---
function renderDashboard() {
    const today = new Date().toDateString();
    
    // Calculate Today's Sales
    const todaySales = db.bills
        .filter(bill => new Date(bill.date).toDateString() === today)
        .reduce((sum, bill) => sum + bill.total, 0);
    
    document.getElementById('dash-sales-today').textContent = formatMoney(todaySales);
    
    // Total Items
    document.getElementById('dash-total-items').textContent = db.inventory.length;

    // Low Stock (< 5)
    const lowStock = db.inventory.filter(item => item.qty < 5).length;
    document.getElementById('dash-low-stock').textContent = lowStock;

    // Total Active Credit
    const totalCredit = db.credit.reduce((sum, c) => sum + parseFloat(c.amount), 0);
    document.getElementById('dash-total-credit').textContent = formatMoney(totalCredit);

    // Recent Transactions
    const recentList = document.getElementById('recent-transactions-list');
    recentList.innerHTML = '';
    
    const recentBills = [...db.bills].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
    
    if (recentBills.length === 0) {
        recentList.innerHTML = '<li class="empty-state">No recent transactions</li>';
    } else {
        recentBills.forEach(bill => {
            const time = new Date(bill.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            const li = document.createElement('li');
            li.className = 'transaction-item';
            li.innerHTML = `
                <div class="transaction-info">
                    <h4>Bill #${bill.id.substring(0, 6).toUpperCase()}</h4>
                    <p>${time} • ${bill.items.length} items</p>
                </div>
                <div class="transaction-amount">${formatMoney(bill.total)}</div>
            `;
            recentList.appendChild(li);
        });
    }
}

// --- Inventory Management ---
function renderInventory(searchQuery = '') {
    const tbody = document.getElementById('inventory-table-body');
    tbody.innerHTML = '';

    const items = db.inventory.filter(item => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No items found</td></tr>';
        return;
    }

    items.forEach(item => {
        const profit = (item.sellPrice - item.buyPrice) * item.qty;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${item.name}</strong></td>
            <td><small class="text-muted">${item.barcode || '-'}</small></td>
            <td><span class="badge" style="background: rgba(255,255,255,0.05);">${item.category || 'General'}</span></td>
            <td>${formatMoney(item.buyPrice)}</td>
            <td>${formatMoney(item.sellPrice)}</td>
            <td class="text-success">${formatMoney(profit)}</td>
            <td>
                <span class="badge ${item.qty < 5 ? 'badge-danger' : 'badge-success'}">${item.qty}</span>
            </td>
            <td class="action-buttons">
                <button class="icon-btn" onclick="editItem('${item.id}')" title="Edit"><i data-lucide="edit"></i></button>
                <button class="icon-btn text-rose" onclick="deleteItem('${item.id}')" title="Delete"><i data-lucide="trash-2"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    lucide.createIcons();
}

function saveItem() {
    const id = document.getElementById('item-id').value;
    const name = document.getElementById('item-name').value;
    const barcode = document.getElementById('item-barcode').value.trim();
    const category = document.getElementById('item-category').value.trim() || 'General';
    const image = document.getElementById('item-image').value.trim();
    const buyPrice = parseFloat(document.getElementById('item-buy-price').value);
    const sellPrice = parseFloat(document.getElementById('item-sell-price').value);
    const qty = parseFloat(document.getElementById('item-qty').value);

    const item = { id: id || generateId(), name, barcode, category, image, buyPrice, sellPrice, qty };

    if (id) {
        const index = db.inventory.findIndex(i => i.id === id);
        if (index !== -1) db.inventory[index] = item;
    } else {
        db.inventory.push(item);
    }

    saveData();
    closeModal('item-modal');
    renderInventory();
    renderDashboard();
}

window.editItem = function(id) {
    const item = db.inventory.find(i => i.id === id);
    if (item) {
        document.getElementById('item-id').value = item.id;
        document.getElementById('item-name').value = item.name;
        document.getElementById('item-barcode').value = item.barcode || '';
        document.getElementById('item-category').value = item.category || 'General';
        document.getElementById('item-image').value = item.image || '';
        document.getElementById('item-buy-price').value = item.buyPrice;
        document.getElementById('item-sell-price').value = item.sellPrice;
        document.getElementById('item-qty').value = item.qty;
        document.getElementById('item-modal-title').textContent = 'Edit Item';
        openModal('item-modal');
    }
};

window.deleteItem = function(id) {
    if (confirm('Are you sure you want to delete this item?')) {
        db.inventory = db.inventory.filter(i => i.id !== id);
        saveData();
        renderInventory();
        renderDashboard();
    }
};

// --- POS / Cart Management ---
function renderPOS(searchQuery = '') {
    const grid = document.getElementById('pos-product-grid');
    grid.innerHTML = '';
    currentPosFocusIndex = -1;

    let items = db.inventory.filter(item => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.barcode && item.barcode === searchQuery.trim())
    );

    if (currentCategory !== 'All') {
        items = items.filter(item => item.category === currentCategory);
    }

    if (items.length === 0) {
        grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1;">No products found</div>';
    } else {
        items.forEach(item => {
            const div = document.createElement('div');
            div.className = `product-card ${item.image ? 'has-image' : ''}`;
            if (item.image) {
                div.style.backgroundImage = `url('${item.image}')`;
            }
            div.onclick = () => openQtyModal(item);
            div.innerHTML = `
                <h4>${item.name}</h4>
                <div class="price">${formatMoney(item.sellPrice)}</div>
                <div class="stock ${item.qty < 5 ? 'text-danger' : ''}">Stock: ${item.qty}</div>
            `;
            grid.appendChild(div);
        });
    }
    
    renderCategoryTabs();
    renderCart();
}

function renderCategoryTabs() {
    const tabContainer = document.getElementById('pos-category-tabs');
    if (!tabContainer) return;

    const categories = ['All', ...new Set(db.inventory.map(item => item.category || 'General'))];
    
    tabContainer.innerHTML = '';
    categories.forEach(cat => {
        const btn = document.createElement('button');
        btn.className = `category-tab ${currentCategory === cat ? 'active' : ''}`;
        btn.textContent = cat;
        btn.onclick = () => {
            currentCategory = cat;
            renderPOS(document.getElementById('pos-search').value);
        };
        tabContainer.appendChild(btn);
    });
}

function updatePosFocus() {
    const cards = document.querySelectorAll('#pos-product-grid .product-card');
    cards.forEach((card, index) => {
        if (index === currentPosFocusIndex) {
            card.classList.add('keyboard-focus');
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            card.classList.remove('keyboard-focus');
        }
    });
}

function openQtyModal(item) {
    selectedPosItem = item;
    document.getElementById('qty-item-name').textContent = item.name;
    const qtyInput = document.getElementById('qty-input');
    qtyInput.value = 1;
    qtyInput.max = item.qty;
    openModal('qty-modal');
    setTimeout(() => {
        qtyInput.focus();
        qtyInput.select();
    }, 100);
}

function addQtyToCart(item, addQty) {
    if (addQty > item.qty) {
        alert('Not enough stock! Available: ' + item.qty);
        return;
    }

    const existingItem = db.cart.find(c => c.id === item.id);
    if (existingItem) {
        if (existingItem.cartQty + addQty <= item.qty) {
            existingItem.cartQty += addQty;
        } else {
            alert('Cannot add more than available stock!');
        }
    } else {
        db.cart.push({ ...item, cartQty: addQty });
    }
    renderCart();
}

function addToCart(item) {
    addQtyToCart(item, 1);
}

window.updateCartQty = function(id, change) {
    const itemIndex = db.cart.findIndex(c => c.id === id);
    if (itemIndex > -1) {
        const item = db.cart[itemIndex];
        const newQty = item.cartQty + change;
        
        if (newQty <= 0) {
            db.cart.splice(itemIndex, 1);
        } else if (newQty > item.qty) {
            alert('Not enough stock!');
        } else {
            item.cartQty = newQty;
        }
        renderCart();
    }
};

function renderCart() {
    const container = document.getElementById('cart-items-container');
    container.innerHTML = '';
    
    if (db.cart.length === 0) {
        container.innerHTML = '<div class="empty-state">Cart is empty</div>';
        document.getElementById('cart-subtotal').textContent = formatMoney(0);
        document.getElementById('cart-total').textContent = formatMoney(0);
        return;
    }

    let total = 0;
    
    db.cart.forEach(item => {
        const itemTotal = item.sellPrice * item.cartQty;
        total += itemTotal;
        
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <div class="cart-item-details">
                <h4>${item.name}</h4>
                <p>${formatMoney(item.sellPrice)} x ${Number(item.cartQty).toLocaleString(undefined, {maximumFractionDigits: 3})}</p>
            </div>
            <div class="cart-item-actions">
                <div class="qty-control">
                    <button class="qty-btn" onclick="updateCartQty('${item.id}', -1)">-</button>
                    <span class="qty-val">${Number(item.cartQty).toLocaleString(undefined, {maximumFractionDigits: 3})}</span>
                    <button class="qty-btn" onclick="updateCartQty('${item.id}', 1)">+</button>
                </div>
            </div>
        `;
        container.appendChild(div);
    });

    document.getElementById('cart-subtotal').textContent = formatMoney(total);
    document.getElementById('cart-total').textContent = formatMoney(total);
}

function clearCart() {
    if (db.cart.length > 0 && confirm('Clear current cart?')) {
        db.cart = [];
        renderCart();
    }
}

async function checkout() {
    if (db.cart.length === 0) {
        alert('Cart is empty!');
        return;
    }

    const total = db.cart.reduce((sum, item) => sum + (item.sellPrice * item.cartQty), 0);
    const phoneInput = document.getElementById('pos-customer-phone');
    const smsStatus = document.getElementById('sms-status');
    const phoneNumber = phoneInput ? phoneInput.value.trim() : '';
    
    // Prepare Receipt
    const receiptItems = document.getElementById('receipt-items');
    receiptItems.innerHTML = '';
    db.cart.forEach(item => {
        receiptItems.innerHTML += `
            <tr>
                <td>${item.name}</td>
                <td>${Number(item.cartQty).toLocaleString(undefined, {maximumFractionDigits: 3})}</td>
                <td>${item.sellPrice}</td>
                <td>${(item.sellPrice * item.cartQty).toFixed(2)}</td>
            </tr>
        `;
    });
    
    document.getElementById('receipt-total-amt').textContent = formatMoney(total);
    document.getElementById('receipt-date').textContent = new Date().toLocaleString();

    const billId = generateId().substring(0, 8).toUpperCase();

    // Generate Barcode
    if (window.JsBarcode) {
        JsBarcode("#receipt-barcode", billId, {
            format: "CODE128",
            width: 2,
            height: 40,
            displayValue: true
        });
    }

    // Print Receipt
    window.print();

    // Send SMS if phone number is provided
    if (phoneNumber && smsStatus) {
        smsStatus.style.display = 'block';
        smsStatus.textContent = "Sending SMS...";
        smsStatus.style.color = "var(--primary)";
        try {
            const response = await fetch('https://textbelt.com/text', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: phoneNumber,
                    message: `Thank you for shopping at NEW NILANI STORES! Your total bill is ${formatMoney(total)}.`,
                    key: 'textbelt', // Free test key
                }),
            });
            const data = await response.json();
            if (data.success) {
                smsStatus.textContent = "SMS sent successfully!";
                smsStatus.style.color = "var(--success)";
            } else {
                smsStatus.textContent = "SMS failed: " + data.error;
                smsStatus.style.color = "var(--danger)";
            }
        } catch (err) {
            smsStatus.textContent = "SMS Error: " + err.message;
            smsStatus.style.color = "var(--danger)";
        }
        setTimeout(() => { smsStatus.style.display = 'none'; }, 5000);
    }

    // Save Bill & Reduce Stock
    const bill = {
        id: billId,
        date: new Date().toISOString(),
        items: [...db.cart],
        total: total,
        phone: phoneNumber || null
    };
    
    db.bills.push(bill);

    // Reduce inventory qty
    db.cart.forEach(cartItem => {
        const invItem = db.inventory.find(i => i.id === cartItem.id);
        if (invItem) {
            invItem.qty -= cartItem.cartQty;
        }
    });

    saveData();
    
    // Clear cart and update UI
    db.cart = [];
    if(phoneInput) phoneInput.value = '';
    renderCart();
    renderPOS();
    renderDashboard();
}

// --- Credit Management ---
function renderCredit(searchQuery = '') {
    const tbody = document.getElementById('credit-table-body');
    tbody.innerHTML = '';

    const items = db.credit.filter(item => 
        item.customer.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No credit records found</td></tr>';
        return;
    }

    const today = new Date();

    items.forEach(item => {
        const borrowDate = new Date(item.date);
        const diffTime = Math.abs(today - borrowDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let daysClass = '';
        if (diffDays > 30) daysClass = 'badge-danger';
        else if (diffDays > 14) daysClass = 'badge-warning';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${item.customer}</strong></td>
            <td>${borrowDate.toLocaleDateString()}</td>
            <td><span class="badge ${daysClass}">${diffDays} days</span></td>
            <td>${item.details}</td>
            <td class="text-danger">${formatMoney(item.amount)}</td>
            <td class="action-buttons">
                <button class="icon-btn text-emerald" onclick="settleCredit('${item.id}')" title="Settle/Pay"><i data-lucide="check-circle"></i></button>
                <button class="icon-btn text-rose" onclick="deleteCredit('${item.id}')" title="Delete"><i data-lucide="trash-2"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    lucide.createIcons();
}

function saveCredit() {
    const id = document.getElementById('credit-id').value;
    const customer = document.getElementById('credit-customer').value;
    const date = document.getElementById('credit-date').value;
    const details = document.getElementById('credit-details').value;
    const amount = parseFloat(document.getElementById('credit-amount').value);

    const record = { id: id || generateId(), customer, date, details, amount };

    if (id) {
        const index = db.credit.findIndex(i => i.id === id);
        if (index !== -1) db.credit[index] = record;
    } else {
        db.credit.push(record);
    }

    saveData();
    closeModal('credit-modal');
    renderCredit();
    renderDashboard();
}

window.settleCredit = function(id) {
    if (confirm('Mark this credit record as settled/paid?')) {
        db.credit = db.credit.filter(i => i.id !== id);
        saveData();
        renderCredit();
        renderDashboard();
    }
};

window.deleteCredit = function(id) {
    if (confirm('Delete this credit record?')) {
        db.credit = db.credit.filter(i => i.id !== id);
        saveData();
        renderCredit();
        renderDashboard();
    }
};

// --- Purchases Management ---
function renderPurchases(searchQuery = '') {
    const tbody = document.getElementById('purchase-table-body');
    tbody.innerHTML = '';

    const items = db.purchases.filter(item => 
        item.supplier.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No purchase records found</td></tr>';
        return;
    }

    // Sort by date desc
    items.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${item.supplier}</strong></td>
            <td>${new Date(item.date).toLocaleDateString()}</td>
            <td>${item.details}</td>
            <td class="text-warning">${formatMoney(item.amount)}</td>
            <td class="action-buttons">
                <button class="icon-btn text-rose" onclick="deletePurchase('${item.id}')" title="Delete"><i data-lucide="trash-2"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    lucide.createIcons();
}

function savePurchase() {
    const id = document.getElementById('purchase-id').value;
    const supplier = document.getElementById('purchase-supplier').value;
    const date = document.getElementById('purchase-date').value;
    const details = document.getElementById('purchase-details').value;
    const amount = parseFloat(document.getElementById('purchase-amount').value);

    const record = { id: id || generateId(), supplier, date, details, amount };

    if (id) {
        const index = db.purchases.findIndex(i => i.id === id);
        if (index !== -1) db.purchases[index] = record;
    } else {
        db.purchases.push(record);
    }

    saveData();
    closeModal('purchase-modal');
    renderPurchases();
}

window.deletePurchase = function(id) {
    if (confirm('Delete this purchase record?')) {
        db.purchases = db.purchases.filter(i => i.id !== id);
        saveData();
        renderPurchases();
    }
};

// ──────────────────────────────────────────────
// Nilani AI Assistant
// ──────────────────────────────────────────────
const GEMINI_API_KEY = 'AIzaSyA3ZCL7qKmA8vtVOsG6bglzlTLi7t7c-nU';

function sendAIMessage() {
    const input = document.getElementById('ai-input');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    addChatMessage('user', text);
    input.value = '';

    const botId = 'bot-' + Date.now();
    addChatMessage('bot', 'Thinking…', botId);

    setTimeout(async () => {
        const ruleResp = processRuleCommand(text);
        if (ruleResp) {
            updateChatMessage(botId, ruleResp);
        } else {
            const resp = await callGeminiAI(text);
            updateChatMessage(botId, resp);
        }
    }, 100);
}

function addChatMessage(role, text, id = null) {
    const history = document.getElementById('ai-chat-history');
    if (!history) return;
    const div = document.createElement('div');
    div.className = `ai-message ${role}`;
    if (id) div.id = id;
    div.textContent = text;
    history.appendChild(div);
    history.scrollTop = history.scrollHeight;
}

function updateChatMessage(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

async function callGeminiAI(userPrompt) {
    try {
        const { GoogleGenerativeAI } = await import('https://esm.run/@google/generative-ai');
        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

        const today = new Date().toISOString().split('T')[0];
        const inventorySummary = db.inventory
            .map(i => `${i.name}: ${i.qty} units @ ${formatMoney(i.sellPrice)}`)
            .join(', ');
        const salesSummary = `Today's bills: ${db.bills.filter(b => b.date && b.date.startsWith(today)).length} transactions.`;

        const context = `You are Nilani AI, a helpful shop assistant for NEW NILANI STORES.
Inventory: ${inventorySummary}.
${salesSummary}
Answer concisely and professionally in English or Sinhala as needed.`;

        const result = await model.generateContent([context, userPrompt]);
        return result.response.text();
    } catch (err) {
        console.error('Gemini error:', err);
        return 'Sorry, I could not reach Gemini right now. Please check your internet connection and try again.';
    }
}

function processRuleCommand(text) {
    const lower = text.toLowerCase();

    if (lower.includes('go to inventory') || lower.includes('show inventory')) {
        document.querySelector('.nav-item[data-target="inventory-view"]')?.click();
        return 'Opening Inventory for you.';
    }
    if (lower.includes('go to pos') || lower.includes('show pos') || lower.includes('open pos')) {
        document.querySelector('.nav-item[data-target="pos-view"]')?.click();
        return 'Opening Point of Sale.';
    }
    if (lower.includes('dashboard')) {
        document.querySelector('.nav-item[data-target="dashboard-view"]')?.click();
        return 'Opening Dashboard.';
    }
    if (lower.includes('clear cart')) {
        db.cart = [];
        renderCart();
        return 'Cart cleared!';
    }

    const addMatch = lower.match(/add (\d+(?:\.\d+)?) (.+?) to cart/);
    if (addMatch) {
        const qty = parseFloat(addMatch[1]);
        const name = addMatch[2].trim();
        const item = db.inventory.find(i => i.name.toLowerCase().includes(name));
        if (item) {
            if (item.qty < qty) return `Only ${item.qty} units of "${item.name}" available.`;
            db.cart.push({ ...item, qty });
            renderCart();
            return `Added ${qty} × "${item.name}" to cart.`;
        }
        return `Could not find "${name}" in inventory.`;
    }

    return null;
}
