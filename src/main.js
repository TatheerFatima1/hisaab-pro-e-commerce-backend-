import './index.css';
import * as d3 from 'd3';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { 
  createIcons, 
  LayoutDashboard, 
  Package, 
  PackagePlus, 
  PackageMinus, 
  FileText, 
  Store, 
  Plus, 
  Search, 
  Filter, 
  Save, 
  Minus, 
  ArrowDown, 
  ArrowUp, 
  Download, 
  AlertTriangle, 
  TrendingUp, 
  X, 
  ChevronRight, 
  IndianRupee, 
  Calendar,
  Trash2
} from 'lucide';

const LUCIDE_ICONS = {
  LayoutDashboard,
  Package,
  PackagePlus,
  PackageMinus,
  FileText,
  Store,
  Plus,
  Search,
  Filter,
  Save,
  ArrowDown,
  ArrowUp,
  Download,
  AlertTriangle,
  TrendingUp,
  X,
  ChevronRight,
  IndianRupee,
  Calendar,
  Trash2
};

// --- Data Structures ---
// (Interfaces removed for pure JavaScript)

function getPlaceholderSVG(text) {
  const svg = `
    <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#EEF2FF"/>
      <text x="50%" y="50%" font-family="Arial" font-size="40" font-weight="bold" fill="#4B5563" text-anchor="middle" dominant-baseline="middle">${text.slice(0, 2).toUpperCase()}</text>
    </svg>
  `;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

const DEFAULT_PRODUCTS = [
  { id: '1', code: 'D001', name: 'Diamond Ring', category: 'Rings', stock: 7, buyPrice: 4000, sellPrice: 5000, image: '' },
  { id: '2', code: 'D002', name: 'Necklace', category: 'Necklaces', stock: 3, buyPrice: 10000, sellPrice: 12000, image: '' },
  { id: '3', code: 'D003', name: 'Earrings', category: 'Earrings', stock: 15, buyPrice: 2800, sellPrice: 3500, image: '' },
  { id: '4', code: 'D004', name: 'Bracelet', category: 'Bracelets', stock: 0, buyPrice: 6500, sellPrice: 8000, image: '' },
];

// --- State Management ---
class AppState {
  constructor() {
    this.activeTab = 'Dashboard';
    this.lowStockOnly = false;
    
    try {
      const savedProducts = localStorage.getItem('hisaab_products');
      this.products = savedProducts ? JSON.parse(savedProducts) : DEFAULT_PRODUCTS;
    } catch (e) {
      console.warn('Failed to load products from localStorage', e);
      this.products = DEFAULT_PRODUCTS;
    }
    
    try {
      const savedLedger = localStorage.getItem('hisaab_ledger');
      this.ledger = savedLedger ? JSON.parse(savedLedger) : [];
    } catch (e) {
      console.warn('Failed to load ledger from localStorage', e);
      this.ledger = [];
    }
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

function renderDeleteModal(productId) {
  const container = document.getElementById('modal-container');
  if(!container) return;

  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  container.innerHTML = `
    <div class="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-md" id="delete-modal-overlay"></div>
      <div class="w-full max-w-[360px] bg-white rounded-[2.5rem] p-8 relative z-[101] shadow-3xl space-y-6 animate-in zoom-in-95 duration-200">
        <div class="relative w-24 h-24 mx-auto mb-2">
           <div class="w-full h-full rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 shadow-sm flex items-center justify-center">
            ${product.image ? `<img src="${product.image}" class="w-full h-full object-cover" />` : `<i data-lucide="package" class="w-8 h-8 text-gray-300"></i>`}
           </div>
           <div class="absolute -bottom-2 -right-2 w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center border-4 border-white">
            <i data-lucide="trash-2" class="w-4 h-4 text-red-600"></i>
           </div>
        </div>
        <div class="text-center space-y-2">
          <h3 class="text-xl font-black text-gray-900 leading-tight">Confirm Delete?</h3>
          <p class="text-[11px] text-gray-400 font-bold px-4 leading-relaxed uppercase tracking-tighter">Are you sure you want to permanently remove <span class="text-gray-900">"${product.name}"</span> from the register?</p>
        </div>
        <div class="flex gap-3 pt-2">
          <button id="delete-cancel" class="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-500 font-black text-[10px] uppercase tracking-widest active:scale-95 transition-all">No, Cancel</button>
          <button id="delete-confirm" class="flex-1 py-4 rounded-2xl bg-red-600 text-white font-black text-[10px] uppercase tracking-widest shadow-xl shadow-red-100 active:scale-95 transition-all">Yes, Delete</button>
        </div>
      </div>
    </div>
  `;

  createIcons({ icons, attrs: { 'stroke-width': 2.5 } });

  const close = () => { container.innerHTML = ''; };
  document.getElementById('delete-modal-overlay')?.addEventListener('click', close);
  document.getElementById('delete-cancel')?.addEventListener('click', close);
  document.getElementById('delete-confirm')?.addEventListener('click', () => {
    state.deleteProduct(productId);
    showToast('Item removed from register!', 'error');
    close();
    renderApp();
  });
}

// --- UI Components ---
const icons = {
  LayoutDashboard, Package, PackagePlus, PackageMinus, FileText, Store, 
  Plus, Search, Filter, Save, Minus, ArrowDown, ArrowUp, Download, 
  AlertTriangle, TrendingUp, X, ChevronRight, IndianRupee, Calendar, Trash2
};

function renderHeader() {
  const container = document.getElementById('app-header');
  if (!container) return;

  const tabs = [
    { id: 'Dashboard', label: 'Dashboard', lucide: 'layout-dashboard' },
    { id: 'Products', label: 'Inventory', lucide: 'package' },
    { id: 'Stock In', label: 'Maal In', lucide: 'package-plus' },
    { id: 'Stock Out', label: 'Bikri Out', lucide: 'package-minus' },
    { id: 'Ledger', label: 'Ledger', lucide: 'file-text' },
    { id: 'Demo Shop', label: 'Demo Shop', lucide: 'store' }
  ];

  container.innerHTML = `
    <div class="px-6 py-4 flex items-center justify-between border-b border-gray-50">
      <div class="flex items-center gap-2">
        <div class="p-1.5 bg-blue-50 rounded-lg">
           <i data-lucide="store" class="w-4 h-4 text-primary"></i>
        </div>
        <h1 class="text-lg font-black text-gray-900 tracking-tight">Hisaab Pro</h1>
      </div>
    </div>
    <nav class="px-6 py-3 overflow-x-auto no-scrollbar flex gap-2">
      ${tabs.map(tab => `
        <button 
          data-tab="${tab.id}"
          class="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 flex items-center gap-2 ${state.activeTab === tab.id ? 'bg-primary text-white shadow-lg shadow-blue-100' : 'text-gray-500 bg-[#F3F4F6] hover:bg-gray-200'}"
        >
          <i data-lucide="${tab.lucide}" class="w-3.5 h-3.5"></i>
          ${tab.label}
        </button>
      `).join('')}
    </nav>
  `;

  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      if (tab) {
        state.activeTab = tab;
        renderApp();
      }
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
  
  const salesMap = {};
  state.ledger.filter(e => e.type === 'OUT').forEach(e => {
    salesMap[e.productName] = (salesMap[e.productName] || 0) + e.qty;
  });
  const topSeller = Object.entries(salesMap).sort((a,b) => b[1] - a[1])[0]?.[0] || '-';

  const lowStockItems = state.products.filter(p => p.stock < 5 && p.stock > 0);

  return `
    <div class="space-y-6 max-w-7xl mx-auto">
      <div class="flex flex-col gap-1">
        <h2 class="text-[28px] font-black text-gray-900 tracking-tight leading-tight">Shop Overview</h2>
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Inventory Value:</span>
          <span class="text-xs font-black text-gray-900">Rs ${stockValue.toLocaleString()}</span>
        </div>
      </div>
      
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        ${renderStatCard('IndianRupee', "Today's Sale", `Rs ${todaySales.toLocaleString()}`, 'bg-[#F0FDF4]', 'border-[#DCFCE7]', 'text-[#16A34A]', 'text-[#065F46]')}
        ${renderStatCard('TrendingUp', "Today's Profit", `Rs ${todayProfit.toLocaleString()}`, 'bg-blue-50', 'border-blue-100', 'text-blue-600', 'text-blue-900')}
        ${renderStatCard('Package', 'Total Stock', `${totalStock} Pcs`, 'bg-gray-50', 'border-gray-100', 'text-gray-600', 'text-gray-900')}
        ${renderStatCard('AlertTriangle', 'Low Stock Items', `${state.products.filter(p => p.stock < 5).length} Items`, 'bg-[#FEF2F2]', 'border-[#FEE2E2]', 'text-[#DC2626]', 'text-[#991B1B]')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white p-8 rounded-[2rem] border border-[#F3F4F6] shadow-sm overflow-hidden">
          <div class="flex items-center justify-between mb-8">
            <div class="space-y-1">
              <h3 class="text-sm font-black text-gray-900 uppercase tracking-widest">Sales Trend</h3>
              <p class="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Last 7 Days Revenue</p>
            </div>
            <div class="flex items-center gap-2">
              <div class="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 rounded-full">
                <div class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
                <span class="text-[9px] font-black text-primary uppercase tracking-tighter">Live</span>
              </div>
            </div>
          </div>
          <div id="sales-chart" class="h-64 w-full relative">
            <!-- D3 Chart will render here -->
          </div>
        </div>

        <div class="bg-white p-8 rounded-[2rem] border border-[#F3F4F6] shadow-sm relative">
          <div class="space-y-1 mb-8">
            <h3 class="text-sm font-black text-gray-900 uppercase tracking-widest">Category Mix</h3>
            <p class="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Distribution by Product Type</p>
          </div>
          <div id="categories-chart" class="h-64 w-full relative">
            <!-- D3 Pie Chart will render here -->
          </div>
        </div>
      </div>

      ${lowStockItems.length > 0 ? `
        <div class="space-y-3">
          ${lowStockItems.map(item => `
            <div class="bg-[#FEF2F2] border-l-4 border-[#DC2626] p-4 rounded-r-2xl flex items-start gap-3">
              <i data-lucide="alert-triangle" class="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5"></i>
              <div class="space-y-0.5">
                <p class="text-xs font-bold text-[#991B1B]">Stock Alert</p>
                <p class="text-[11px] text-[#DC2626] leading-tight">
                  <span class="font-bold">${item.name}</span> (${item.code}) is running low - Only ${item.stock} left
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
        <i data-lucide="${icon.replace(/[A-Z]/g, (m, offset) => (offset > 0 ? '-' : '') + m.toLowerCase()).toLowerCase()}" class="w-4 h-4 ${text}"></i>
        <p class="text-[9px] font-extrabold uppercase tracking-widest opacity-60 ${text}">${label}</p>
      </div>
      <p class="text-2xl font-black tracking-tight truncate ${subText}">${value}</p>
    </div>
  `;
}

function renderProductList() {
  const content = document.getElementById('app-content');
  if(!content) return '';

  const searchInput = document.getElementById('search-input');
  const query = searchInput?.value.toLowerCase() || '';

  const filteredProducts = state.products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(query) || p.code.toLowerCase().includes(query);
    const matchesLowStock = state.lowStockOnly ? p.stock < 5 : true;
    return matchesSearch && matchesLowStock;
  });

  return `
    <div class="space-y-6 max-w-7xl mx-auto">
      <div class="flex items-center justify-between">
        <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Product Inventory</h2>
        <button id="btn-add-product" class="bg-primary text-white text-xs px-4 py-2.5 rounded-full font-bold flex items-center gap-1.5 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i> New Product
        </button>
      </div>

      <div class="flex gap-2">
        <div class="relative flex-1">
          <i data-lucide="search" class="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <input id="search-input" type="text" placeholder="Search Name or Code..." value="${query}" class="w-full pl-11 pr-4 py-3 bg-[#F3F4F6] border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary focus:bg-white outline-none transition-all placeholder:text-gray-400 font-medium">
        </div>
        <div class="flex gap-1.5">
          <button id="btn-toggle-low-stock" class="w-11 h-11 flex items-center justify-center rounded-2xl transition-all active:scale-90 ${state.lowStockOnly ? 'bg-red-500 text-white shadow-lg shadow-red-100' : 'bg-[#F3F4F6] text-gray-400 hover:bg-gray-200'}">
            <i data-lucide="alert-triangle" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <div class="bg-white rounded-[2rem] border border-[#F3F4F6] shadow-sm overflow-x-auto">
        <table class="w-full text-left text-sm min-w-[600px]">
          <thead class="bg-[#F9FAFB] text-gray-400 uppercase text-[10px] font-bold tracking-widest border-b border-[#F3F4F6]">
            <tr>
              <th class="px-6 py-4">Item</th>
              <th class="px-6 py-4 text-center">Stock</th>
              <th class="px-6 py-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#F3F4F6]">
            ${filteredProducts.length > 0 ? filteredProducts.map(p => `
              <tr class="hover:bg-[#F9FAFB] transition-colors group">
                <td class="px-6 py-4">
                  <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 shadow-sm shrink-0 flex items-center justify-center">
                      ${p.image ? `<img src="${p.image}" class="w-full h-full object-cover" />` : `<i data-lucide="package" class="w-6 h-6 text-gray-300"></i>`}
                    </div>
                    <div class="space-y-0.5">
                      <p class="font-bold text-gray-800 leading-tight">${p.name}</p>
                      <p class="text-[10px] text-gray-400 font-bold uppercase tracking-tight">${p.code} • ${p.category} • Rs ${p.sellPrice}</p>
                    </div>
                  </div>
                </td>
                <td class="px-6 py-4 text-center">
                  <span class="font-black text-sm ${p.stock < 5 ? 'text-[#DC2626]' : 'text-[#16A34A]'}">
                    ${p.stock} <span class="text-[9px] font-bold opacity-40 ml-0.5 uppercase tracking-tighter">Pcs</span>
                  </span>
                </td>
                <td class="px-6 py-4 pr-8">
                  <div class="flex gap-2 items-center justify-end">
                    <button data-stock-in="${p.id}" title="Stock In" class="w-9 h-9 flex items-center justify-center rounded-xl bg-green-50 text-green-600 hover:bg-green-600 hover:text-white transition-all active:scale-90">
                      <i data-lucide="plus" class="w-4 h-4"></i>
                    </button>
                    <button data-stock-out="${p.id}" title="Stock Out" class="w-9 h-9 flex items-center justify-center rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all active:scale-90 disabled:opacity-20" ${p.stock === 0 ? 'disabled' : ''}>
                      <i data-lucide="minus" class="w-4 h-4"></i>
                    </button>
                    <div class="w-px h-6 bg-gray-100 mx-1"></div>
                    <button data-delete="${p.id}" title="Delete Item" class="w-9 h-9 flex items-center justify-center rounded-xl bg-red-100 text-red-700 hover:bg-red-700 hover:text-white transition-all active:scale-90">
                      <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                  </div>
                </td>
              </tr>
            `).join('') : `
              <tr>
                <td colspan="3" class="px-6 py-12 text-center text-gray-400 font-bold">
                  Nothing found... try a different search!
                </td>
              </tr>
            `}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderStockIn() {
  const today = new Date().toISOString().split('T')[0];
  return `
    <div class="space-y-6 max-w-2xl mx-auto">
      <div class="flex items-center gap-3">
        <div class="bg-primary text-white p-3 rounded-2xl shadow-lg shadow-blue-100">
          <i data-lucide="package-plus" class="w-6 h-6"></i>
        </div>
        <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Add New Stock</h2>
      </div>

      <form id="stock-in-form" class="bg-white p-8 rounded-[2rem] border border-[#F3F4F6] shadow-sm space-y-6">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Select Product</label>
            <select 
              id="stock-in-select"
              required name="productId"
              class="w-full px-4 py-4 rounded-2xl border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all font-medium appearance-none"
            >
              <option value="">-- Choose Product --</option>
              ${state.products.map(p => `<option value="${p.id}">${p.name} (${p.code})</option>`).join('')}
            </select>
          </div>
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Date</label>
            <input type="date" required name="date" value="${today}" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-primary outline-none transition-all font-medium">
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Quantity In</label>
            <input type="number" required name="qty" placeholder="50" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-primary outline-none transition-all font-medium">
          </div>
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Price</label>
            <input type="number" name="price" placeholder="4200" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-primary outline-none transition-all font-medium">
          </div>
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Supplier/Source</label>
          <input type="text" name="name" placeholder="Vendor Name" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-primary outline-none transition-all font-medium">
        </div>

        <button type="submit" class="w-full bg-primary text-white font-black py-5 rounded-2xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 active:scale-95">
          <i data-lucide="save" class="w-5 h-5"></i> Add to Inventory
        </button>
      </form>
    </div>
  `;
}

function renderStockOut() {
  const today = new Date().toISOString().split('T')[0];
  return `
    <div class="space-y-6 max-w-2xl mx-auto">
      <div class="flex items-center gap-3">
        <div class="bg-[#DC2626] text-white p-3 rounded-2xl shadow-lg shadow-red-100">
          <i data-lucide="package-minus" class="w-6 h-6"></i>
        </div>
        <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Record New Sale</h2>
      </div>

      <form id="stock-out-form" class="bg-white p-8 rounded-[2rem] border border-[#F3F4F6] shadow-sm space-y-6">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Select Product</label>
            <select id="stock-out-select" required name="productId" class="w-full px-4 py-4 rounded-2xl border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-[#DC2626] outline-none transition-all font-medium appearance-none">
              <option value="">-- Choose Product --</option>
              ${state.products.filter(p => p.stock > 0).map(p => `<option value="${p.id}">${p.name} (Stock: ${p.stock})</option>`).join('')}
            </select>
          </div>
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Date</label>
            <input type="date" required name="date" value="${today}" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-[#DC2626] outline-none transition-all font-medium">
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Quantity Sold</label>
            <input type="number" required name="qty" placeholder="1" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-[#DC2626] outline-none transition-all font-medium">
          </div>
          <div class="space-y-1">
            <label class="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest px-1">Sale Price</label>
            <input type="number" name="price" placeholder="5000" class="w-full px-4 py-4 rounded-2xl bg-[#F3F4F6] focus:bg-white border-none focus:ring-2 focus:ring-[#DC2626] outline-none transition-all font-medium">
          </div>
        </div>

        <button type="submit" class="w-full bg-[#DC2626] text-white font-black py-5 rounded-2xl flex items-center justify-center gap-2 hover:bg-red-700 transition-all shadow-xl shadow-red-100 active:scale-95">
          <i data-lucide="minus" class="w-5 h-5"></i> Record Sale
        </button>
      </form>
    </div>
  `;
}

function renderLedger() {
  return `
    <div class="space-y-6 max-w-7xl mx-auto">
      <div class="flex items-center justify-between">
        <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Ledger Report</h2>
        <button id="download-csv" class="w-10 h-10 flex items-center justify-center rounded-full bg-[#16A34A] text-white shadow-lg shadow-green-100 active:scale-90 transition-all">
          <i data-lucide="download" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="bg-white rounded-[2rem] border border-[#F3F4F6] overflow-hidden shadow-sm">
        <div class="overflow-x-auto no-scrollbar">
          <table class="w-full text-left text-[11px] whitespace-nowrap">
            <thead class="bg-[#F9FAFB] text-gray-400 uppercase font-black tracking-widest border-b border-[#F3F4F6]">
              <tr>
                <th class="px-6 py-4">Timestamp</th>
                <th class="px-6 py-4">Item</th>
                <th class="px-6 py-4">Action</th>
                <th class="px-6 py-4">Profit</th>
                <th class="px-6 py-4 text-right">Stock Flow</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F3F4F6]">
              ${state.ledger.map(e => `
                <tr class="hover:bg-[#F9FAFB]/50 transition-colors">
                  <td class="px-6 py-4">
                    <p class="font-bold text-gray-700">${e.time}</p>
                    <p class="text-[9px] text-gray-400 uppercase font-medium">${e.date}</p>
                  </td>
                  <td class="px-6 py-4">
                    <p class="font-black text-gray-900 leading-tight">${e.productName}</p>
                    <p class="text-[10px] text-gray-400 font-bold uppercase tracking-tight">${e.productCode}</p>
                  </td>
                  <td class="px-6 py-4">
                    <div class="flex items-center gap-1 px-3 py-1 rounded-full w-min font-black text-[9px] uppercase tracking-tighter ${e.type === 'IN' ? 'bg-[#F0FDF4] text-[#16A34A]' : 'bg-[#FEF2F2] text-[#DC2626]'}">
                      <i data-lucide="${e.type === 'IN' ? 'arrow-down' : 'arrow-up'}" class="w-2.5 h-2.5"></i>
                      ${e.qty}
                    </div>
                  </td>
                  <td class="px-6 py-4 font-black text-[10px]">
                    ${e.type === 'OUT' && e.buyPriceAtTime ? `
                      <span class="${(e.pricePerPiece - e.buyPriceAtTime) >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}">
                        Rs ${((e.pricePerPiece - e.buyPriceAtTime) * e.qty).toLocaleString()}
                      </span>
                    ` : '<span class="text-gray-300">N/A</span>'}
                  </td>
                  <td class="px-6 py-4 text-right">
                    <div class="flex items-center gap-3 justify-end group">
                      ${e.type === 'OUT' ? `
                        <button data-invoice="${e.id}" class="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 hover:bg-primary hover:text-white transition-all opacity-0 group-hover:opacity-100 active:scale-90">
                          <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                        </button>
                      ` : ''}
                      <div class="flex items-center gap-2 text-gray-300 font-bold">
                        <span>${e.prevStock}</span>
                        <i data-lucide="chevron-right" class="w-3 h-3"></i>
                        <span class="text-gray-900 font-black">${e.afterStock}</span>
                      </div>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderDemoShop() {
  return `
    <div class="space-y-6 max-w-7xl mx-auto">
      <div class="space-y-1">
        <h2 class="text-2xl font-black text-gray-900 tracking-tight leading-tight">Demo Diamond Shop</h2>
        <p class="text-xs font-bold text-gray-400 uppercase tracking-widest">Customer View Example</p>
      </div>

      <div class="bg-[#FEFCE8] border border-[#FEF08A] p-5 rounded-[2rem] flex gap-4 text-yellow-800 text-[11px] leading-relaxed">
        <div class="bg-yellow-200 w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"><i data-lucide="alert-triangle" class="w-5 h-5"></i></div>
        <p><span class="font-black uppercase tracking-tighter block mb-1">Note:</span> Buying items will reduce inventory and update the ledger in real-time.</p>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        ${state.products.map(p => `
          <div class="bg-white rounded-[2.5rem] p-4 border border-[#F3F4F6] shadow-sm flex flex-col gap-4 group transition-all hover:shadow-xl hover:shadow-blue-50">
            <div class="relative aspect-square overflow-hidden rounded-[2rem] bg-[#F9FAFB] border border-[#F3F4F6] flex items-center justify-center">
              ${p.image ? `<img src="${p.image}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />` : `<i data-lucide="package" class="w-10 h-10 text-gray-300"></i>`}
              ${p.stock === 0 ? '<div class="absolute inset-0 bg-white/60 flex items-center justify-center backdrop-blur-[2px]"><span class="bg-[#DC2626] text-white px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">Sold Out</span></div>' : ''}
            </div>
            <div class="space-y-1 px-1">
              <h4 class="font-black text-sm text-gray-900 leading-tight truncate">${p.name}</h4>
              <p class="text-primary font-black text-xs">Rs ${p.sellPrice.toLocaleString()}</p>
              <div class="flex items-center gap-1.5 mt-1">
                 <div class="w-1.5 h-1.5 rounded-full ${p.stock > 0 ? 'bg-[#16A34A]' : 'bg-gray-300'}"></div>
                 <p class="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">${p.stock > 0 ? `Stock: ${p.stock}` : 'Sold Out'}</p>
              </div>
            </div>
            <button data-buy="${p.id}" class="w-full py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${p.stock > 0 ? 'bg-primary text-white shadow-lg shadow-blue-100 active:scale-90' : 'bg-[#F3F4F6] text-gray-300'}" ${p.stock === 0 ? 'disabled' : ''}>
              ${p.stock > 0 ? 'Buy Now' : 'Out of Stock'}
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// --- PDF Generation ---
function generateInvoicePDF(entryId) {
  const entry = state.ledger.find(e => e.id === entryId);
  if (!entry || entry.type !== 'OUT') return;

  const doc = new jsPDF();
  const product = state.products.find(p => p.id === entry.productId);

  // Header
  doc.setFontSize(24);
  doc.setTextColor(37, 99, 235); // primary color
  doc.text('HISAAB PRO', 105, 20, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('Official Sales Invoice', 105, 26, { align: 'center' });

  // Invoice Details
  doc.setTextColor(31, 41, 55);
  doc.setFontSize(12);
  doc.text(`Invoice ID: #INV-${entry.id.toUpperCase()}`, 20, 45);
  doc.text(`Date: ${entry.date}`, 20, 52);
  doc.text(`Time: ${entry.time}`, 20, 59);

  doc.text('Bill To:', 140, 45);
  doc.setFont('helvetica', 'bold');
  doc.text(entry.customerSupplier, 140, 52);
  doc.setFont('helvetica', 'normal');

  // Table
  const tableData = [
    [
      entry.productName,
      entry.productCode,
      entry.qty.toString(),
      `Rs ${entry.pricePerPiece.toLocaleString()}`,
      `Rs ${(entry.qty * entry.pricePerPiece).toLocaleString()}`
    ]
  ];

  doc.autoTable({
    startY: 70,
    head: [['Item Name', 'Code', 'Qty', 'Unit Price', 'Total']],
    body: tableData,
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    margin: { left: 20, right: 20 }
  });

  const finalY = doc.lastAutoTable.finalY + 10;

  // Totals
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`Grand Total: Rs ${(entry.qty * entry.pricePerPiece).toLocaleString()}`, 190, finalY + 10, { align: 'right' });

  // Footer
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(150, 150, 150);
  doc.text('Thank you for your business!', 105, 280, { align: 'center' });
  doc.text('Generated by Hisaab Pro Portfolio App', 105, 286, { align: 'center' });

  doc.save(`Invoice-${entry.productCode}-${entry.date.replace(/\//g, '-')}.pdf`);
  showToast('Invoice generated successfully!');
}

// --- Charting ---
function initCategoriesChart() {
  try {
    const container = document.getElementById('categories-chart');
    if (!container) return;

    container.innerHTML = '';
    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    if (width === 0 || height === 0) return;

    // Prepare Data
    const categorySales = {};
    state.products.forEach(p => {
      const sales = state.ledger
        .filter(e => e.productId === p.id && e.type === 'OUT')
        .reduce((sum, e) => sum + (e.qty * e.pricePerPiece), 0);
      if (sales > 0) {
        categorySales[p.category] = (categorySales[p.category] || 0) + sales;
      }
    });

    const data = Object.entries(categorySales).map(([key, val]) => ({ label: key, value: val }));
    if (data.length === 0) {
      container.innerHTML = '<div class="h-full flex items-center justify-center text-gray-400 font-bold uppercase text-[10px]">No sales data yet</div>';
      return;
    }

    const radius = Math.min(width, height) / 2 - 20;
    const svg = d3.select('#categories-chart')
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${width / 2}, ${height / 2})`);

    const color = d3.scaleOrdinal()
      .domain(data.map(d => d.label))
      .range(['#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#16A34A']);

    const pie = d3.pie().value(d => d.value);
    const arc = d3.arc().innerRadius(radius * 0.6).outerRadius(radius);

    svg.selectAll('path')
      .data(pie(data))
      .enter()
      .append('path')
      .attr('d', arc)
      .attr('fill', (d) => color(d.data.label))
      .attr('stroke', 'white')
      .style('stroke-width', '4px')
      .style('opacity', 0.8)
      .transition()
      .duration(1000)
      .attrTween('d', function(d) {
        const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, d);
        return function(t) { return arc(i(t)); };
      });

    // Legend
    const legend = d3.select('#categories-chart')
      .append('div')
      .attr('class', 'absolute bottom-0 left-0 right-0 flex flex-wrap justify-center gap-x-4 gap-y-1 pb-2');

    legend.selectAll('div')
      .data(data)
      .enter()
      .append('div')
      .attr('class', 'flex items-center gap-1.5')
      .html(d => `
        <div class="w-2 h-2 rounded-full" style="background: ${color(d.label)}"></div>
        <span class="text-[9px] font-black text-gray-500 uppercase tracking-tighter">${d.label}</span>
      `);
  } catch (err) {
    console.error('Categories chart error:', err);
  }
}

function initSalesChart() {
  try {
    const container = document.getElementById('sales-chart');
    if (!container) return;

    // Clear previous content
    container.innerHTML = '';

    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    if (width === 0 || height === 0) return;

    // Prepare Data
    const days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toLocaleDateString('en-GB');
      const sales = state.ledger
        .filter(e => e.date === dateStr && e.type === 'OUT')
        .reduce((sum, e) => sum + (e.qty * e.pricePerPiece), 0);
      return { 
        label: i === 6 ? 'Today' : dateStr.split('/')[0], 
        fullDate: dateStr,
        value: sales 
      };
    });

    const margin = { top: 20, right: 10, bottom: 30, left: 0 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    const svg = d3.select('#sales-chart')
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleBand()
      .range([0, chartWidth])
      .domain(days.map(d => d.label))
      .padding(0.4);

    const y = d3.scaleLinear()
      .range([chartHeight, 0])
      .domain([0, Math.max(...days.map(d => d.value), 1000) * 1.1]);

    // Gradient
    const gradient = svg.append("defs")
      .append("linearGradient")
      .attr("id", "bar-gradient")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "0%")
      .attr("y2", "100%");

    gradient.append("stop")
      .attr("offset", "0%")
      .attr("stop-color", "#2563EB");

    gradient.append("stop")
      .attr("offset", "100%")
      .attr("stop-color", "#60A5FA");

    // Bars
    svg.selectAll(".bar")
      .data(days)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", d => x(d.label) || 0)
      .attr("width", x.bandwidth())
      .attr("y", chartHeight)
      .attr("height", 0)
      .attr("rx", 8)
      .attr("fill", "url(#bar-gradient)")
      .transition()
      .duration(1000)
      .delay((_, i) => i * 100)
      .attr("y", d => y(d.value))
      .attr("height", d => chartHeight - y(d.value));

    // Labels
    svg.selectAll(".label")
      .data(days)
      .enter()
      .append("text")
      .attr("class", "label")
      .attr("x", d => (x(d.label) || 0) + x.bandwidth() / 2)
      .attr("y", chartHeight + 20)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("font-weight", "900")
      .attr("fill", "#94A3B8")
      .attr("text-transform", "uppercase")
      .text(d => d.label);

    // Values on hover
    const tooltip = d3.select('body').append('div')
      .attr('class', 'absolute hidden bg-gray-900 text-white px-2 py-1 rounded text-[10px] font-bold pointer-events-none z-[200]')
      .text('');

    svg.selectAll(".bar")
      .on("mouseover", (event, d) => {
        tooltip.classed('hidden', false);
        tooltip.text(`Rs ${d.value.toLocaleString()}`);
        d3.select(event.currentTarget).transition().duration(200).attr("opacity", 0.8);
      })
      .on("mousemove", (event) => {
        tooltip
          .style("left", (event.pageX + 10) + "px")
          .style("top", (event.pageY - 10) + "px");
      })
      .on("mouseout", (event) => {
        tooltip.classed('hidden', true);
        d3.select(event.currentTarget).transition().duration(200).attr("opacity", 1);
      });
  } catch (err) {
    console.error('Sales chart error:', err);
  }
}

// --- Main Render Functions ---
function renderApp() {
  const activeElementId = document.activeElement?.id;
  const cursorPosition = document.activeElement?.selectionStart;

  renderHeader();
  const content = document.getElementById('app-content');
  if(!content) return;

  switch(state.activeTab) {
    case 'Dashboard': content.innerHTML = renderDashboard(); break;
    case 'Products': content.innerHTML = renderProductList(); break;
    case 'Stock In': content.innerHTML = renderStockIn(); break;
    case 'Stock Out': content.innerHTML = renderStockOut(); break;
    case 'Ledger': content.innerHTML = renderLedger(); break;
    case 'Demo Shop': content.innerHTML = renderDemoShop(); break;
  }

  createIcons({ icons: LUCIDE_ICONS, attrs: { 'stroke-width': 2.5 } });
  setupEventListeners();

  if (state.activeTab === 'Dashboard') {
    initSalesChart();
    initCategoriesChart();
  }

  if (activeElementId) {
    const el = document.getElementById(activeElementId);
    if (el) {
      el.focus();
      if (cursorPosition !== undefined && cursorPosition !== null && el.setSelectionRange) {
        el.setSelectionRange(cursorPosition, cursorPosition);
      }
    }
  }
}

function setupEventListeners() {
  // Navigation is handled in renderHeader - it clears innerHTML so listeners are naturally managed or re-attached
  
  // Search Input
  document.getElementById('search-input')?.addEventListener('input', () => {
    renderApp();
  });

  // Toggle Low Stock
  document.getElementById('btn-toggle-low-stock')?.addEventListener('click', () => {
    state.lowStockOnly = !state.lowStockOnly;
    renderApp();
  });

  // Add Product Modal
  document.getElementById('btn-add-product')?.addEventListener('click', () => {
    renderAddModal();
  });

  // Forms
  document.getElementById('stock-in-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const rawDate = data.get('date');
    const formattedDate = rawDate.split('-').reverse().join('/'); // YYYY-MM-DD to DD/MM/YYYY
    
    state.updateStock(data.get('productId'), Number(data.get('qty')), 'IN', { 
      price: Number(data.get('price')), 
      name: data.get('name'),
      date: formattedDate
    });
    showToast('Stock added successfully!');
    state.activeTab = 'Dashboard';
    renderApp();
  });

  document.getElementById('stock-out-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const rawDate = data.get('date');
    const formattedDate = rawDate.split('-').reverse().join('/'); // YYYY-MM-DD to DD/MM/YYYY

    state.updateStock(data.get('productId'), Number(data.get('qty')), 'OUT', { 
      price: Number(data.get('price')),
      note: 'Normal Sale',
      date: formattedDate
    });
    showToast('Sale recorded successfully!');
    state.activeTab = 'Dashboard';
    renderApp();
  });

  // Download CSV
  document.getElementById('download-csv')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const headers = ['Date','Time','Code','Item','Type','Qty','Price','Profit','Pehle','Baad'];
    const rows = state.ledger.map(e => {
      const profit = e.type === 'OUT' && e.buyPriceAtTime ? ((e.pricePerPiece - e.buyPriceAtTime) * e.qty) : 0;
      return [
        e.date, 
        e.time, 
        e.productCode, 
        e.productName, 
        e.type, 
        e.qty, 
        e.pricePerPiece,
        profit,
        e.prevStock, 
        e.afterStock
      ];
    });
    const csvContent = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Hisaab-Pro-${new Date().getTime()}.csv`;
    link.click();
  });
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if(!container) return;

  const toast = document.createElement('div');
  toast.className = `fixed top-8 right-8 z-[60] px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-black uppercase tracking-tight animate-in fade-in slide-in-from-right-4 duration-300 ${type === 'success' ? 'bg-[#16A34A] text-white' : 'bg-[#DC2626] text-white outline outline-4 outline-red-100'}`;
  toast.innerHTML = `
    <div class="p-1 bg-white/20 rounded-lg"><i data-lucide="${type === 'success' ? 'plus' : 'alert-triangle'}" class="w-4 h-4 stroke-[3]"></i></div>
    ${message}
  `;
  container.appendChild(toast);
  createIcons({ icons, attrs: { 'stroke-width': 3 } });

  setTimeout(() => {
    toast.classList.add('animate-out', 'fade-out', 'slide-out-to-right-4');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function renderAddModal() {
  const container = document.getElementById('modal-container');
  if(!container) return;

  let base64Image = '';

  container.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-md" id="modal-overlay"></div>
      <div class="w-full max-w-[400px] bg-white rounded-[3rem] p-8 relative z-10 shadow-3xl space-y-8 animate-in zoom-in-95 duration-200">
        <div class="flex items-center justify-between">
          <h2 class="text-2xl font-black text-gray-900 tracking-tight">Add New Product</h2>
          <button id="modal-close" class="w-10 h-10 flex items-center justify-center hover:bg-[#F3F4F6] rounded-full transition-colors active:scale-90"><i data-lucide="x" class="w-6 h-6 text-gray-400"></i></button>
        </div>
        <form id="add-product-form" class="space-y-5">
           <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Product Name</label>
              <input name="name" required placeholder="Diamond Ring" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Category</label>
              <input name="category" required placeholder="Rings" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
          </div>

          <div class="space-y-1.5 px-1">
            <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Add Product Photo</label>
            <div class="flex items-center gap-4">
              <div id="image-preview" class="w-16 h-16 bg-[#F3F4F6] rounded-2xl flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-200">
                <i data-lucide="package" class="w-6 h-6 text-gray-300"></i>
              </div>
              <input type="file" id="image-upload" accept="image/*" class="hidden">
              <label for="image-upload" class="bg-[#F3F4F6] px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer hover:bg-gray-200 transition-all">Upload Photo</label>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Item Code</label>
              <input name="code" required placeholder="D001" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Initial Stock</label>
              <input name="stock" type="number" required placeholder="10" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Buy Price</label>
              <input name="buy" type="number" placeholder="4000" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
            <div class="space-y-1.5 px-1">
              <label class="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sell Price</label>
              <input name="sell" type="number" placeholder="5000" class="w-full px-5 py-4 rounded-[1.5rem] border-none bg-[#F3F4F6] focus:bg-white focus:ring-2 focus:ring-primary outline-none transition-all text-sm font-medium">
            </div>
          </div>
          <div class="flex gap-4 pt-4">
            <button type="button" id="modal-cancel" class="flex-1 py-5 rounded-[1.5rem] bg-[#F3F4F6] text-gray-400 font-black text-xs uppercase tracking-widest active:scale-95 transition-all">Cancel</button>
            <button type="submit" class="flex-1 py-5 rounded-[1.5rem] bg-primary text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-100 active:scale-95 transition-all">Save Product</button>
          </div>
        </form>
      </div>
    </div>
  `;

  createIcons({ icons, attrs: { 'stroke-width': 2.5 } });

  const close = () => { container.innerHTML = ''; };
  document.getElementById('modal-close')?.addEventListener('click', close);
  document.getElementById('modal-overlay')?.addEventListener('click', close);
  document.getElementById('modal-cancel')?.addEventListener('click', close);

  document.getElementById('image-upload')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        base64Image = event.target?.result;
        const preview = document.getElementById('image-preview');
        if (preview) {
          preview.innerHTML = `<img src="${base64Image}" class="w-full h-full object-cover">`;
          preview.classList.remove('border-dashed');
        }
      };
      reader.readAsDataURL(file);
    }
  });

  document.getElementById('add-product-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const newProduct = {
      id: Math.random().toString(36).substr(2, 9),
      name: data.get('name'),
      category: data.get('category'),
      code: data.get('code'),
      stock: Number(data.get('stock')),
      buyPrice: Number(data.get('buy')) || 0,
      sellPrice: Number(data.get('sell')) || 5000,
      image: base64Image || getPlaceholderSVG(data.get('code'))
    };
    state.products.push(newProduct);
    state.save();
    showToast('New product added successfully!');
    close();
    renderApp();
  });
}

// --- Init ---
const appContainer = document.getElementById('app');
if (appContainer) {
  appContainer.addEventListener('click', (e) => {
    const target = e.target;
    const btnStockIn = target.closest('[data-stock-in]');
    const btnStockOut = target.closest('[data-stock-out]');
    const btnDelete = target.closest('[data-delete]');
    const btnBuy = target.closest('[data-buy]');
    const btnInvoice = target.closest('[data-invoice]');

    if (btnStockIn) {
      const id = btnStockIn.getAttribute('data-stock-in');
      state.updateStock(id, 1, 'IN', {});
      showToast('Maal jud gaya!');
      renderApp();
    } else if (btnStockOut) {
      const id = btnStockOut.getAttribute('data-stock-out');
      state.updateStock(id, 1, 'OUT', {});
      showToast('Bikri note ho gayi!');
      renderApp();
    } else if (btnDelete) {
      const id = btnDelete.getAttribute('data-delete');
      renderDeleteModal(id);
    } else if (btnBuy) {
      const id = btnBuy.getAttribute('data-buy');
      state.updateStock(id, 1, 'OUT', { name: 'Demo Customer', note: 'Sold from Demo Shop' });
      showToast('Shukriya! Order confirm ho gaya');
      renderApp();
    } else if (btnInvoice) {
      const id = btnInvoice.getAttribute('data-invoice');
      generateInvoicePDF(id);
    }
  });
}

renderApp();

window.addEventListener('resize', () => {
  if (state.activeTab === 'Dashboard') {
    initSalesChart();
    initCategoriesChart();
  }
});
