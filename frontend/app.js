// app.js

const API_BASE_URL = 'http://localhost:3000/api'; // Pastikan ini sesuai dengan port server Anda
let productData = []; // Menyimpan data produk untuk Price dan Stok

// --- UTILITY ---
function getToken() {
    // Di aplikasi nyata, token didapatkan dari form login, lalu disimpan
    return localStorage.getItem('jwtToken'); 
}

// Fungsi untuk menangani respons API
function handleApiError(response) {
    if (!response.ok) {
        // Ini akan menangkap status 400 (dari validasi stok) atau 500
        // Melempar error agar ditangkap di block catch
        return response.json().then(errorData => {
            throw new Error(errorData.message || `HTTP Error: ${response.status}`);
        });
    }
    return response.json();
}


// ----------------------------------------------------------------
// --- 1. Dashboard (Soal 10: GET /api/products/top-selling) ---
// ----------------------------------------------------------------
async function loadDashboard() {
    const token = getToken();
    if (!token) return;

    try {
        const response = await fetch(`${API_BASE_URL}/products/top-selling`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        const data = await handleApiError(response);
        
        const tbody = document.querySelector('#top-selling-table tbody');
        tbody.innerHTML = ''; 

        if (data.length === 0) {
             tbody.innerHTML = '<tr><td colspan="2">Tidak ada data penjualan.</td></tr>';
             return;
        }

        data.forEach(item => {
            const row = tbody.insertRow();
            row.insertCell(0).innerText = item.Product_name;
            row.insertCell(1).innerText = item.Total_Penjualan;
        });

    } catch (error) {
        console.error('Gagal memuat dashboard:', error);
        alert(`Gagal memuat data Top Selling: ${error.message}. Pastikan server berjalan.`);
    }
}


// ----------------------------------------------------------------
// --- 2. Transaksi Penjualan (Soal 11: POST /api/products/sell) ---
// ----------------------------------------------------------------

// Memuat Dropdown Produk (Menggunakan GET /api/products)
async function loadProductDropdown() {
    const token = getToken();
    if (!token) return;

    try {
        // Mengambil semua produk untuk dropdown dan validasi stok
        const response = await fetch(`${API_BASE_URL}/products`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        const data = await handleApiError(response);
        productData = data; // Simpan data global untuk validasi harga/stok

        const select = document.getElementById('product-select');
        select.innerHTML = '<option value="">-- Pilih Produk --</option>'; 

        productData.forEach(item => {
            const option = document.createElement('option');
            option.value = item.Product_code;
            option.innerText = `${item.Product_name} (Stok: ${item.Stock})`;
            select.appendChild(option);
        });

        updateTransactionForm(); // Inisialisasi form

    } catch (error) {
        console.error('Gagal memuat dropdown produk:', error);
    }
}

// Update Harga dan Subtotal ketika produk dipilih
function updateTransactionForm() {
    const code = document.getElementById('product-select').value;
    const product = productData.find(p => p.Product_code === code);
    
    if (product) {
        document.getElementById('price').value = product.Price;
    } else {
        document.getElementById('price').value = 0;
    }
    calculateSubtotal();
}

// Kalkulasi Subtotal
function calculateSubtotal() {
    const price = parseFloat(document.getElementById('price').value) || 0;
    const quantity = parseInt(document.getElementById('quantity').value) || 0;
    document.getElementById('subtotal').value = (price * quantity).toFixed(2);
}


// Menyimpan Transaksi (Memanggil Stored Procedure Transaksional)
async function saveTransaction() {
    const token = getToken();
    const statusEl = document.getElementById('transaksi-status');
    
    // Reset status visual
    statusEl.innerText = 'Memproses...'; 
    statusEl.classList.remove('success', 'error');

    const productCode = document.getElementById('product-select').value;
    const quantity = parseInt(document.getElementById('quantity').value);
    
    // 1. Validasi Input Dasar
    if (!productCode || quantity <= 0) {
        statusEl.innerText = 'Pilih produk dan masukkan quantity yang valid.';
        statusEl.classList.add('error'); 
        return;
    }

    const selectedProduct = productData.find(p => p.Product_code === productCode);
    if (!selectedProduct) return;
    
    // 2. Validasi Stok (Frontend)
    if (quantity > selectedProduct.Stock) {
        statusEl.innerText = `Gagal! Stok ${selectedProduct.Product_name} hanya ${selectedProduct.Stock}.`;
        statusEl.classList.add('error'); 
        return;
    }

    // Generate kode transaksi sederhana (disarankan menggunakan UUID/timestamp di backend)
    const salesCode = `TRX-${Date.now()}`; 

    const body = {
        sales_code: salesCode,
        product_code: productCode,
        quantity: quantity
    };

    try {
        const response = await fetch(`${API_BASE_URL}/products/sell`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(body)
        });
        
        const result = await response.json();

        if (response.ok) {
            statusEl.classList.add('success'); 
            statusEl.innerText = result.message;
            // Refresh semua data terkait setelah sukses
            loadMasterData(1);
            loadProductDropdown(); 
            loadDashboard();
        } else {
            statusEl.classList.add('error'); 
            // Menampilkan pesan error dari SP (misalnya "Stok produk tidak mencukupi.")
            statusEl.innerText = `Gagal Transaksi: ${result.message}`;
        }

    } catch (error) {
        statusEl.classList.add('error'); 
        statusEl.innerText = `Error: ${error.message}. Cek koneksi server dan konsol.`;
        console.error('Error transaksi:', error);
    }
}


// ----------------------------------------------------------------
// --- 3. Master Data (Soal 8 & 9: GET /api/products/search) ---
// ----------------------------------------------------------------

async function loadMasterData(page = 1) {
    const token = getToken();
    const search = document.getElementById('search-input').value;

    try {
        const response = await fetch(`${API_BASE_URL}/products/search?nama=${search}&page=${page}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        const result = await handleApiError(response);

        const tbody = document.querySelector('#master-data-table tbody');
        tbody.innerHTML = '';
        
        if (result.data && result.data.length > 0) {
            result.data.forEach(item => {
                const row = tbody.insertRow();
                row.insertCell(0).innerText = item.Product_code;
                row.insertCell(1).innerText = item.Product_name;
                row.insertCell(2).innerText = item.Price;
                row.insertCell(3).innerText = item.Stock;
                // Tombol Edit/Delete
                row.insertCell(4).innerHTML = `<button onclick="editProduct('${item.Product_code}')">Edit</button> <button onclick="deleteProduct('${item.Product_code}')">Hapus</button>`;
            });
        } else {
             tbody.innerHTML = '<tr><td colspan="5">Data tidak ditemukan.</td></tr>';
        }
        
        // Paginasi Logikanya perlu ditambahkan di sini (Jika ada waktu, buat tombol 1, 2, 3...)

    } catch (error) {
        console.error('Gagal memuat master data:', error);
    }
}

// Logika Dummy CRUD Lanjutan
function showCreateModal() { alert("Simulasi Tambah Produk: Memanggil POST /api/products. (Logika form/modal perlu ditambahkan)"); }
function editProduct(code) { alert(`Simulasi Edit Produk ${code}: Memanggil PUT /api/products/${code}. (Logika form/modal perlu ditambahkan)`); }

// Implementasi nyata DELETE
async function deleteProduct(code) { 
    if(!confirm(`Yakin hapus produk ${code}? (Memanggil DELETE /api/products/${code})`)) {
        return;
    }

    const token = getToken();
    try {
        const response = await fetch(`${API_BASE_URL}/products/${code}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 204) {
             alert(`Produk ${code} berhasil dihapus.`);
             loadMasterData(1);
             loadProductDropdown(); 
             loadDashboard();
        } else {
             const errorResult = await response.json();
             alert(`Gagal menghapus: ${errorResult.message}`);
        }

    } catch (error) {
         alert(`Error jaringan saat menghapus produk: ${code}. Cek koneksi server.`);
    }
}