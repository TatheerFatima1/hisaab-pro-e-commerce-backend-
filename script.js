/**
 * Hisaab Pro - Portfolio App
 * Standalone Vanilla JS Version
 */

// --- Constants & Defaults ---
const DEFAULT_PRODUCTS = [
  { id: '1', code: 'D001', name: 'Diamond Ring', category: 'Rings', stock: 7, buyPrice: 4000, sellPrice: 5000, image: '' },
  { id: '2', code: 'D002', name: 'Necklace', category: 'Necklaces', stock: 3, buyPrice: 10000, sellPrice: 12000, image: '' },
  { id: '3', code: 'D003', name: 'Earrings', category: 'Earrings', stock: 15, buyPrice: 2800, sellPrice: 3500, image: '' },
  { id: '4', code: 'D004', name: 'Bracelet', category: 'Bracelets', stock: 0, buyPrice: 6500, sellPrice: 8000, image: '' },
];

function getPlaceholderSVG(text) {
  const svg = `
    <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#EEF2FF"/>
      <text x="50%" y="50%" font-family="Arial" font-size="40" font-weight="bold" fill="#4B5563" text-anchor="middle" dominant-baseline="middle">${text.slice(0, 2).toUpperCase()}</text>
    </svg>
  `;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

// --- State Management ---
class AppState {
  constructor() {
    this.activeTab = 'Dashboard';
    this.lowStockOnly = false;
    
    const savedProducts = localStorage.getItem('hisaab_products');
    this.products = savedProducts ? JSON.parse(savedProducts) : DEFAULT_PRODUCTS;
    
    const savedLedger = localStorage.getItem('hisaab_ledger');
    this.ledger = savedLedger ? JSON.parse(savedLedger) : [];
  }

  save() {
    localStorage.setItem('hisaab_products', JSON.stringify(this.products));
    localStorage.setItem('hisaab_ledger', JSON.stringify(this.ledger));
  }

  addLedgerEntry(entry) {
    const now = new Date();
    const newEntry = {
      ...entry,
      id: Math.random().toString(36).substr(2, 9),
      date: entry.date || now.toLocaleDateString('en-GB'),
      time: entry.time || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    this.ledger.unshift(newEntry);
    this.save();
    return newEntry;
  }

  updateStock(productId, qty, type, details) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    const prevStock = product.stock;
    const afterStock = type === 'IN' ? prevStock + qty : prevStock - qty;
    
    product.stock = afterStock;
    this.addLedgerEntry({
      productId: product.id,
      productName: product.name,
      productCode: product.code,
      type,
      qty,
      prevStock,
      afterStock,
      pricePerPiece: details.price || (type === 'IN' ? product.buyPrice : product.sellPrice),
      buyPriceAtTime: type === 'OUT' ? product.buyPrice : undefined,
      customerSupplier: details.name || (type === 'IN' ? 'Supplier' : 'Customer'),
      note: details.note || '',
      date: details.date,
      time: details.time
    });
    this.save();
  }

  deleteProduct(productId) {
    this.products = this.products.filter(p => p.id !== productId);
    this.save();
  }
}

const state = new AppState();

// --- UI Rendering ---

function renderApp() {
    renderHeader();
    const content = document.getElementById('app-content');
    
    switch (state.activeTab) {
        case 'Dashboard': content.innerHTML = renderDashboard(); break;
        case 'Products': content.innerHTML = renderProductList(); break;
        case 'Stock In': content.innerHTML = renderStockIn(); break;
        case 'Stock Out': content.innerHTML = renderStockOut(); break;
        case 'Ledger': content.innerHTML = renderLedger(); break;
        case 'Demo Shop': content.innerHTML = renderDemoShop(); break;
    }

    // Refresh icons
    lucide.createIcons();
    setupEventListeners();

    if (state.activeTab === 'Dashboard') {
        setTimeout(() => {
            initSalesChart();
            initCategoriesChart();
        }, 50);
    }
}

function renderHeader() {
    const nav = document.getElementById('app-nav');
    const header = document.getElementById('app-header');
    
    header.innerHTML = `
        <div class="px-6 py-4 flex items-center justify-between border-b border-gray-50">
            <div class="flex items-center gap-2">
                <div class="p-1.5 bg-blue-50 rounded-lg">
                    <i data-lucide="store" class="w-4 h-4 text-blue-600"></i>
                </div>
                <h1 class="text-lg font-black text-gray-900 tracking-tight">Hisaab Pro</h1>
            </div>
            <div class="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-300">
                <i data-lucide="user" class="w-4 h-4"></i>
            </div>
        </div>
    `;

    const tabs = [
        { id: 'Dashboard', label: 'Dashboard', lucide: 'layout-dashboard' },
        { id: 'Products', label: 'Inventory', lucide: 'package' },
        { id: 'Stock In', label: 'Maal In', lucide: 'package-plus' },
        { id: 'Stock Out', label: 'Bikri Out', lucide: 'package-minus' },
        { id: 'Ledger', label: 'Ledger', lucide: 'file-text' },
        { id: 'Demo Shop', label: 'Demo', lucide: 'store' }
    ];

    nav.innerHTML = tabs.map(tab => `
        <button 
            data-tab="${tab.id}"
            class="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 flex items-center gap-2 ${state.activeTab === tab.id ? 'active-tab' : 'text-gray-500 bg-gray-100 hover:bg-gray-200'}"
        >
            <i data-lucide="${tab.lucide}" class="w-3.5 h-3.5"></i>
            ${tab.label}
        </button>
    `).join('');

    nav.querySelectorAll('[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.activeTab = btn.dataset.tab;
            renderApp();
        });
    });
}

function renderDashboard() {
    const today = new Date().toLocaleDateString('en-GB');
    const todaySales = state.ledger
        .filter(e => e.date === today && e.type === 'OUT')
        .reduce((sum, e) => sum + (e.qty * e.pricePerPiece), 0);
    
    const todayProfit = state.ledger
        .filter(e => e.date === today && e.type === 'OUT' && e.buyPriceAtTime)
        .reduce((sum, e) => sum + ((e.pricePerPiece - (e.buyPriceAtTime || 0)) * e.qty), 0);

    const totalStock = state.products.reduce((sum, p) => sum + p.stock, 0);
    const stockValue = state.products.reduce((sum, p) => sum + (p.stock * p.buyPrice), 0);
    const lowStockItems = state.products.filter(p => p.stock < 5 && p.stock > 0);

    return `
        <div class="space-y-6 max-w-7xl mx-auto animate-slide-in">
            <div class="flex flex-col gap-1">
                <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Overview</h2>
                <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Inventory Value: Rs ${stockValue.toLocaleString()}</p>
            </div>
            
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                ${renderStatCard('indian-rupee', "Today's Sale", `Rs ${todaySales.toLocaleString()}`, 'bg-green-50', 'border-green-100', 'text-green-600', 'text-green-900')}
                ${renderStatCard('trending-up', "Today's Profit", `Rs ${todayProfit.toLocaleString()}`, 'bg-blue-50', 'border-blue-100', 'text-blue-600', 'text-blue-900')}
                ${renderStatCard('package', 'Total Stock', `${totalStock} Pcs`, 'bg-gray-50', 'border-gray-100', 'text-gray-600', 'text-gray-900')}
                ${renderStatCard('alert-triangle', 'Low Stock', `${state.products.filter(p => p.stock < 5).length} Items`, 'bg-red-50', 'border-red-100', 'text-red-600', 'text-red-900')}
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm overflow-hidden">
                    <h3 class="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">Sales Trend (Last 7 Days)</h3>
                    <div id="sales-chart" class="h-64 w-full relative"></div>
                </div>
                <div class="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm relative">
                    <h3 class="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">Category Value</h3>
                    <div id="categories-chart" class="h-64 w-full relative"></div>
                </div>
            </div>

            ${lowStockItems.length > 0 ? `
                <div class="space-y-3">
                    <h3 class="text-xs font-black text-red-500 uppercase tracking-widest px-2">Warnings</h3>
                    ${lowStockItems.map(item => `
                        <div class="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-2xl flex items-start gap-3">
                            <i data-lucide="alert-triangle" class="w-5 h-5 text-red-500 shrink-0 mt-0.5"></i>
                            <div class="space-y-0.5">
                                <p class="text-[11px] text-red-600 leading-tight">
                                    <span class="font-bold">${item.name}</span> is running low - Only ${item.stock} left
                                </p>
                            </div>
                        </div>
                    `).join('')}
                </div>
            ` : ''}
        </div>
    `;
}

function renderStatCard(icon, label, value, color, border, text, subText) {
    return `
        <div class="p-5 rounded-[2rem] border flex flex-col gap-3 transition-all hover:scale-[1.02] ${color} ${border}">
            <div class="flex items-center gap-2">
                <i data-lucide="${icon}" class="w-4 h-4 ${text}"></i>
                <p class="text-[9px] font-extrabold uppercase tracking-widest opacity-60 ${text}">${label}</p>
            </div>
            <p class="text-xl font-black tracking-tight truncate ${subText}">${value}</p>
        </div>
    `;
}

function renderProductList() {
    const query = document.getElementById('search-input')?.value.toLowerCase() || '';
    const filteredProducts = state.products.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(query) || p.code.toLowerCase().includes(query);
        const matchesLowStock = state.lowStockOnly ? p.stock < 5 : true;
        return matchesSearch && matchesLowStock;
    });

    return `
        <div class="space-y-6 animate-slide-in">
            <div class="flex items-center justify-between">
                <h2 class="text-2xl font-black text-gray-900 tracking-tight">Products</h2>
                <button id="btn-add-product" class="bg-blue-600 text-white text-xs px-4 py-2.5 rounded-full font-bold flex items-center gap-2 active:scale-95 shadow-lg shadow-blue-100">
                    <i data-lucide="plus" class="w-4 h-4"></i> Add New
                </button>
            </div>

            <div class="flex gap-2">
                <div class="relative flex-1">
                    <i data-lucide="search" class="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
                    <input id="search-input" type="text" placeholder="Search..." value="${query}" class="w-full pl-11 pr-4 py-3 bg-gray-100 border-none rounded-2xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 transition-all">
                </div>
                <button id="btn-toggle-low-stock" class="w-11 h-11 flex items-center justify-center rounded-2xl transition-all ${state.lowStockOnly ? 'bg-red-500 text-white shadow-lg shadow-red-100' : 'bg-gray-100 text-gray-400'}">
                    <i data-lucide="alert-triangle" class="w-4 h-4"></i>
                </button>
            </div>

            <div class="bg-white rounded-[2rem] border border-gray-100 shadow-sm overflow-hidden overflow-x-auto">
                <table class="w-full text-left text-sm min-w-[600px]">
                    <thead class="bg-gray-50 text-gray-400 uppercase text-[10px] font-bold tracking-widest">
                        <tr>
                            <th class="px-6 py-4">Product</th>
                            <th class="px-6 py-4">Stock</th>
                            <th class="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-50">
                        ${filteredProducts.length > 0 ? filteredProducts.map(p => `
                            <tr class="hover:bg-gray-50 transition-colors">
                                <td class="px-6 py-4">
                                    <div class="flex items-center gap-4">
                                        <div class="w-10 h-10 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center shrink-0">
                                            ${p.image ? `<img src="${p.image}" class="w-full h-full object-cover">` : `<i data-lucide="package" class="w-5 h-5 text-gray-300"></i>`}
                                        </div>
                                        <div>
                                            <p class="font-bold text-gray-800">${p.name}</p>
                                            <p class="text-[10px] text-gray-400 uppercase font-bold">${p.code} • Rs ${p.sellPrice}</p>
                                        </div>
                                    </div>
                                </td>
                                <td class="px-6 py-4 font-black ${p.stock < 5 ? 'text-red-600' : 'text-green-600'}">
                                    ${p.stock} <span class="text-[9px] text-gray-300 uppercase">Pcs</span>
                                </td>
                                <td class="px-6 py-4">
                                    <div class="flex gap-2 justify-end">
                                        <button data-stock-in="${p.id}" class="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center hover:bg-green-600 hover:text-white transition-all"><i data-lucide="plus" class="w-4 h-4"></i></button>
                                        <button data-stock-out="${p.id}" class="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-600 hover:text-white transition-all"><i data-lucide="minus" class="w-4 h-4"></i></button>
                                        <button data-delete="${p.id}" class="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 flex items-center justify-center hover:bg-red-600 hover:text-white transition-all"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                                    </div>
                                </td>
                            </tr>
                        `).join('') : `<tr><td colspan="3" class="p-12 text-center text-gray-400">No products found</td></tr>`}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderStockIn() {
    const today = new Date().toISOString().split('T')[0];
    return `
        <div class="max-w-2xl mx-auto space-y-6 animate-slide-in">
            <h2 class="text-2xl font-black text-gray-900">Add Stock (Maal In)</h2>
            <form id="stock-in-form" class="glass-card p-8 rounded-[2rem] space-y-4">
                <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Product</label>
                        <select name="productId" required class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-blue-600">
                            <option value="">Select...</option>
                            ${state.products.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Date</label>
                        <input type="date" name="date" value="${today}" required class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-blue-600">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Quantity</label>
                        <input type="number" name="qty" required placeholder="0" class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-blue-600">
                    </div>
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Cost Price</label>
                        <input type="number" name="price" placeholder="4000" class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-blue-600">
                    </div>
                </div>
                <button type="submit" class="w-full py-5 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-100 active:scale-95 transition-all">Record Entry</button>
            </form>
        </div>
    `;
}

function renderStockOut() {
    const today = new Date().toISOString().split('T')[0];
    return `
        <div class="max-w-2xl mx-auto space-y-6 animate-slide-in">
            <h2 class="text-2xl font-black text-gray-900">Record Sale (Bikri Out)</h2>
            <form id="stock-out-form" class="glass-card p-8 rounded-[2rem] space-y-4">
                <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Product</label>
                        <select name="productId" required class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                            <option value="">Select...</option>
                            ${state.products.filter(p => p.stock > 0).map(p => `<option value="${p.id}">${p.name} (Stock: ${p.stock})</option>`).join('')}
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Date</label>
                        <input type="date" name="date" value="${today}" required class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Quantity</label>
                        <input type="number" name="qty" required placeholder="0" class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                    </div>
                    <div class="space-y-1">
                        <label class="text-[10px] font-black text-gray-400 uppercase px-1">Sale Price</label>
                        <input type="number" name="price" placeholder="5000" class="w-full p-4 rounded-2xl bg-white border border-gray-100 outline-none focus:ring-2 focus:ring-red-500">
                    </div>
                </div>
                <button type="submit" class="w-full py-5 bg-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-red-100 active:scale-95 transition-all">Record Sale</button>
            </form>
        </div>
    `;
}

function renderLedger() {
    return `
        <div class="max-w-7xl mx-auto space-y-6 animate-slide-in">
            <div class="flex items-center justify-between">
                <h2 class="text-2xl font-black text-gray-900 tracking-tight">Ledger</h2>
                <button id="download-csv" class="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center shadow-lg shadow-green-100"><i data-lucide="download" class="w-4 h-4"></i></button>
            </div>
            <div class="bg-white rounded-[2rem] border border-gray-100 shadow-sm overflow-hidden overflow-x-auto">
                <table class="w-full text-left text-[11px] whitespace-nowrap">
                    <thead class="bg-gray-50 text-gray-400 uppercase font-black tracking-widest border-b border-gray-100">
                        <tr>
                            <th class="px-6 py-4">Time</th>
                            <th class="px-6 py-4">Product</th>
                            <th class="px-6 py-4">Type</th>
                            <th class="px-6 py-4">Qty</th>
                            <th class="px-6 py-4">Profit</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-50">
                        ${state.ledger.map(e => `
                            <tr>
                                <td class="px-6 py-4">
                                    <p class="font-bold text-gray-800">${e.time}</p>
                                    <p class="text-[9px] text-gray-400 uppercase">${e.date}</p>
                                </td>
                                <td class="px-6 py-4">
                                    <p class="font-black text-gray-900">${e.productName}</p>
                                    <p class="text-[9px] text-gray-400 uppercase">${e.productCode}</p>
                                </td>
                                <td class="px-6 py-4">
                                    <span class="px-3 py-1 rounded-full text-[9px] font-black uppercase ${e.type === 'IN' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}">${e.type}</span>
                                </td>
                                <td class="px-6 py-4 font-black">${e.qty}</td>
                                <td class="px-6 py-4">
                                    ${e.type === 'OUT' && e.buyPriceAtTime ? `
                                        <span class="font-black ${((e.pricePerPiece - e.buyPriceAtTime) * e.qty) >= 0 ? 'text-green-600' : 'text-red-600'}">
                                            Rs ${((e.pricePerPiece - e.buyPriceAtTime) * e.qty).toLocaleString()}
                                        </span>
                                    ` : '<span class="text-gray-300">-</span>'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderDemoShop() {
    return `
        <div class="max-w-7xl mx-auto space-y-8 animate-slide-in">
            <div class="flex flex-col gap-1">
                <h2 class="text-2xl font-black text-gray-900 tracking-tight">Demo Jewellery Shop</h2>
                <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Customer Storefront Example</p>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-6">
                ${state.products.map(p => `
                    <div class="bg-white rounded-[2.5rem] p-4 border border-gray-100 shadow-sm flex flex-col gap-4 group transition-all hover:shadow-xl">
                        <div class="relative aspect-square overflow-hidden rounded-[2rem] bg-gray-50 flex items-center justify-center">
                            ${p.image ? `<img src="${p.image}" class="w-full h-full object-cover group-hover:scale-110 transition-all duration-500">` : `<i data-lucide="package" class="w-8 h-8 text-gray-200"></i>`}
                            ${p.stock === 0 ? '<div class="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center"><span class="bg-red-600 text-white px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest">Sold Out</span></div>' : ''}
                        </div>
                        <div class="px-1">
                            <h4 class="font-black text-sm text-gray-900 truncate">${p.name}</h4>
                            <p class="text-blue-600 font-black text-xs">Rs ${p.sellPrice.toLocaleString()}</p>
                        </div>
                        <button data-buy="${p.id}" class="w-full py-4 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all ${p.stock > 0 ? 'bg-blue-600 text-white active:scale-95' : 'bg-gray-100 text-gray-300'}" ${p.stock === 0 ? 'disabled' : ''}>
                            Buy Now
                        </button>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

// --- Event Handlers ---

function setupEventListeners() {
    // Product Search
    document.getElementById('search-input')?.addEventListener('input', () => {
        const content = document.getElementById('app-content');
        content.innerHTML = renderProductList();
        lucide.createIcons();
        setupEventListeners();
    });

    // Toggle Low Stock
    document.getElementById('btn-toggle-low-stock')?.addEventListener('click', () => {
        state.lowStockOnly = !state.lowStockOnly;
        renderApp();
    });

    // Stock In Form
    document.getElementById('stock-in-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = new FormData(e.target);
        state.updateStock(data.get('productId'), Number(data.get('qty')), 'IN', {
            price: Number(data.get('price')),
            date: data.get('date')
        });
        showToast('Inventory updated!');
        state.activeTab = 'Products';
        renderApp();
    });

    // Stock Out Form
    document.getElementById('stock-out-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = new FormData(e.target);
        state.updateStock(data.get('productId'), Number(data.get('qty')), 'OUT', {
            price: Number(data.get('price')),
            date: data.get('date')
        });
        showToast('Sale recorded!');
        state.activeTab = 'Products';
        renderApp();
    });

    // Demo Buy
    document.querySelectorAll('[data-buy]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.buy;
            state.updateStock(id, 1, 'OUT', { name: 'Demo Customer' });
            showToast('Item purchased!');
            renderApp();
        });
    });

    // Delete Modal / Trigger
    document.querySelectorAll('[data-delete]').forEach(btn => {
        btn.addEventListener('click', () => {
            if(confirm('Are you sure you want to delete this item?')) {
                state.deleteProduct(btn.dataset.delete);
                showToast('Deleted item');
                renderApp();
            }
        });
    });

    // Stock Shortcuts In Inventory
    document.querySelectorAll('[data-stock-in]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.activeTab = 'Stock In';
            renderApp();
            setTimeout(() => {
                const select = document.getElementById('stock-in-select');
                if(select) select.value = btn.dataset.stockIn;
            }, 10);
        });
    });

    document.querySelectorAll('[data-stock-out]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.activeTab = 'Stock Out';
            renderApp();
            setTimeout(() => {
                const select = document.getElementById('stock-out-select');
                if(select) select.value = btn.dataset.stockOut;
            }, 10);
        });
    });

    // CSV Download
    document.getElementById('download-csv')?.addEventListener('click', () => {
        const headers = 'Date,Time,Product,Code,Type,Qty,Price,Supplier/Customer\n';
        const rows = state.ledger.map(e => 
            `${e.date},${e.time},${e.productName},${e.productCode},${e.type},${e.qty},${e.pricePerPiece},${e.customerSupplier}`
        ).join('\n');
        
        const blob = new Blob([headers + rows], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ledger-${new Date().toLocaleDateString()}.csv`;
        a.click();
    });

    // Invoice PDF Trigger (In script, you'd call a function similar to previous main.js logic)
    document.querySelectorAll('[data-invoice]').forEach(btn => {
        btn.addEventListener('click', () => {
            generateInvoicePDFLocal(btn.dataset.invoice);
        });
    });
}

// Reuse jspdf logic
function generateInvoicePDFLocal(entryId) {
    const { jsPDF } = window.jspdf;
    const entry = state.ledger.find(e => e.id === entryId);
    if (!entry) return;

    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text('HISAAB PRO INVOICE', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Invoice ID: #INV-${entry.id.toUpperCase()}`, 20, 40);
    doc.text(`Date: ${entry.date} ${entry.time}`, 20, 46);
    doc.text(`Customer: ${entry.customerSupplier}`, 20, 52);

    doc.autoTable({
        startY: 65,
        head: [['Item', 'Code', 'Qty', 'Price', 'Total']],
        body: [[
            entry.productName,
            entry.productCode,
            entry.qty,
            `Rs ${entry.pricePerPiece}`,
            `Rs ${entry.qty * entry.pricePerPiece}`
        ]],
        theme: 'grid'
    });

    doc.save(`Invoice-${entry.id}.pdf`);
    showToast('PDF Saved');
}

function showToast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `fixed top-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-black uppercase tracking-widest animate-slide-in ${type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`;
    toast.innerHTML = `
        <i data-lucide="${type === 'success' ? 'check-circle' : 'alert-triangle'}" class="w-4 h-4"></i>
        <span>${msg}</span>
    `;
    container.appendChild(toast);
    lucide.createIcons();
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
        toast.style.transition = 'all 0.4s ease';
        setTimeout(() => toast.remove(), 400);
    }, 2500);
}

// --- Charts Logic ---

function initSalesChart() {
    const container = document.getElementById('sales-chart');
    if (!container) return;
    container.innerHTML = '';
    
    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if(width === 0) return;

    const margin = { top: 20, right: 10, bottom: 20, left: 10 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const today = new Date();
    const data = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (6 - i));
        const dateStr = d.toLocaleDateString('en-GB');
        const sales = state.ledger
            .filter(e => e.date === dateStr && e.type === 'OUT')
            .reduce((sum, e) => sum + (e.qty * e.pricePerPiece), 0);
        return { label: dateStr.split('/')[0], value: sales };
    });

    const svg = d3.select('#sales-chart')
        .append('svg')
        .attr('width', width)
        .attr('height', height)
        .append('g')
        .attr('transform', `translate(${margin.left}, ${margin.top})`);

    const x = d3.scaleBand().domain(data.map(d => d.label)).range([0, innerWidth]).padding(0.4);
    const y = d3.scaleLinear().domain([0, d3.max(data, d => d.value) || 1000]).range([innerHeight, 0]);

    svg.selectAll('.bar')
        .data(data)
        .enter()
        .append('rect')
        .attr('class', 'bar')
        .attr('x', d => x(d.label))
        .attr('y', innerHeight)
        .attr('width', x.bandwidth())
        .attr('height', 0)
        .attr('rx', 4)
        .attr('fill', '#2563EB')
        .transition().duration(800)
        .attr('y', d => y(d.value))
        .attr('height', d => innerHeight - y(d.value));

    // Simple labels
    svg.selectAll('.label')
        .data(data)
        .enter()
        .append('text')
        .attr('x', d => x(d.label) + x.bandwidth()/2)
        .attr('y', innerHeight + 15)
        .attr('text-anchor', 'middle')
        .attr('class', 'text-[8px] font-bold fill-gray-400')
        .text(d => d.label);
}

function initCategoriesChart() {
    const container = document.getElementById('categories-chart');
    if (!container) return;
    container.innerHTML = '';
    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if(width === 0) return;

    const categories = {};
    state.products.forEach(p => {
        categories[p.category] = (categories[p.category] || 0) + (p.stock * p.buyPrice);
    });

    const data = Object.entries(categories).map(([label, value]) => ({ label, value }));
    if(data.length === 0) return;

    const radius = Math.min(width, height) / 2 - 20;
    const svg = d3.select('#categories-chart')
        .append('svg')
        .attr('width', width)
        .attr('height', height)
        .append('g')
        .attr('transform', `translate(${width / 2}, ${height / 2})`);

    const color = d3.scaleOrdinal().range(['#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981']);
    const pie = d3.pie().value(d => d.value);
    const arc = d3.arc().innerRadius(radius * 0.5).outerRadius(radius);

    svg.selectAll('path')
        .data(pie(data))
        .enter()
        .append('path')
        .attr('d', arc)
        .attr('fill', (d, i) => color(i))
        .attr('stroke', 'white')
        .style('stroke-width', '2px');
}

// Initial Boot
window.onload = renderApp;
