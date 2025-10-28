// controllers/productController.js
const db = require('../config/db');

// --- 1. CREATE (Tambah Produk - POST /api/products) ---
exports.createProduct = async (req, res) => {
    // Ambil data dari body request 
    const { Product_code, Product_name, Price, Stock } = req.body; 
    
    // Validasi input
    if (!Product_code || !Product_name || Price === undefined || Stock === undefined) {
        return res.status(400).send({ message: "Semua kolom (Product_code, Product_name, Price, Stock) wajib diisi." });
    }

    try {
        const query = 'INSERT INTO produk (Product_code, Product_name, Price, Stock) VALUES (?, ?, ?, ?)';
        
        await db.execute(query, [Product_code, Product_name, Price, Stock]);
        
        res.status(201).send({ message: "Produk berhasil ditambahkan.", data: { Product_code, Product_name } });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).send({ message: "Kode produk sudah ada. Gunakan kode lain." });
        }
        console.error("Error creating produk:", error);
        res.status(500).send({ message: "Gagal menambahkan produk karena masalah server." });
    }
};

// --- 2. READ ALL (Daftar Produk - GET /api/products) ---
exports.getAllProducts = async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT Id_product, Product_code, Product_name, Price, Stock FROM produk');
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error fetching all produk:", error);
        res.status(500).send({ message: "Gagal mengambil data produk." });
    }
};

// --- 3. READ ONE (Detail Produk - GET /api/products/:productCode) ---
exports.getProductByCode = async (req, res) => {
    const { productCode } = req.params;
    
    try {
        const [rows] = await db.execute('SELECT * FROM produk WHERE Product_code = ?', [productCode]);
        
        if (rows.length === 0) {
            return res.status(404).send({ message: `Produk dengan kode ${productCode} tidak ditemukan.` });
        }
        
        res.status(200).json(rows[0]);
    } catch (error) {
        console.error("Error fetching produk by code:", error);
        res.status(500).send({ message: "Gagal mengambil detail produk." });
    }
};

// --- 4. UPDATE (Perbarui Produk - PUT /api/products/:productCode) ---
exports.updateProduct = async (req, res) => {
    const { productCode } = req.params;
    // Ambil data dari body request
    const { Product_name, Price, Stock } = req.body;
    
    // Logic 
    const updateFields = [];
    const updateValues = [];

    if (Product_name !== undefined) {
        updateFields.push('Product_name = ?');
        updateValues.push(Product_name);
    }
    if (Price !== undefined) {
        updateFields.push('Price = ?');
        updateValues.push(Price);
    }
    if (Stock !== undefined) {
        updateFields.push('Stock = ?');
        updateValues.push(Stock);
    }
    
    // Validasi
    if (updateFields.length === 0) {
        return res.status(400).send({ message: "Setidaknya satu kolom (Product_name, Price, atau Stock) harus diisi untuk diperbarui." });
    }
    
    try {
        // query UPDATE
        const query = `UPDATE produk SET ${updateFields.join(', ')} WHERE Product_code = ?`;
        
        // Tambahkan Product_code ke akhir array values untuk klausa WHERE
        updateValues.push(productCode); 

        // Eksekusi query dengan array values dinamis
        const [result] = await db.execute(query, updateValues);

        if (result.affectedRows === 0) {
            return res.status(404).send({ message: `Produk dengan kode ${productCode} tidak ditemukan.` });
        }
        
        res.status(200).send({ message: "Produk berhasil diperbarui." });
    } catch (error) {
        console.error("Error updating produk:", error);
        res.status(500).send({ message: "Gagal memperbarui produk." });
    }
};

// --- 5. DELETE (Hapus Produk - DELETE /api/products/:productCode) ---
exports.deleteProduct = async (req, res) => {
    const { productCode } = req.params;
    
    try {
        const [result] = await db.execute('DELETE FROM produk WHERE Product_code = ?', [productCode]);
        
        if (result.affectedRows === 0) {
            return res.status(404).send({ message: `Produk dengan kode ${productCode} tidak ditemukan.` });
        }
        
        res.sendStatus(204); 
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
             return res.status(409).send({ 
                 message: "Produk tidak dapat dihapus karena sudah tercatat dalam transaksi penjualan (Foreign Key Constraint)." 
             });
        }
        console.error("Error deleting produk:", error);
        res.status(500).send({ message: "Gagal menghapus produk." });
    }
};

// --- 6. READ WITH FILTER & PAGINATION (Soal 9) ---
exports.getProductWithFilterAndPagination = async (req, res) => {
    // 1. Ambil dan Atur Parameter
    const { nama, page } = req.query; // Filter nama dan nomor halaman

    // Konfigurasi Paginasi
    const limit = 10; // Jumlah item per halaman
    const pageNumber = parseInt(page) || 1; // Default ke halaman 1
    const offset = (pageNumber - 1) * limit; // Menghitung offset untuk query SQL

    try {
        // 2. Bangun Kondisi WHERE (Filter Nama)
        let whereClause = '';
        const queryParams = [];

        if (nama) {
            // Menggunakan LIKE %...% untuk pencarian parsial (case-insensitive)
            whereClause = 'WHERE Product_name LIKE ?';
            // Nilai harus diawali dan diakhiri dengan %
            queryParams.push(`%${nama}%`);
        }

        // 3. Query Total Data (Paginasi)
        // whereClause dan queryParams 
        const [countRows] = await db.execute(`SELECT COUNT(*) as total FROM produk ${whereClause}`, queryParams);
        const totalItems = countRows[0].total;
        const totalPages = Math.ceil(totalItems / limit);

        // 4. Query Mengambil Data dengan LIMIT dan OFFSET
        // 🚨 PERBAIKAN: Menghilangkan whitespace berlebih di awal query
        const dataQuery = `SELECT Id_product, Product_code, Product_name, Price, Stock 
FROM produk 
${whereClause}
ORDER BY Product_name
LIMIT ? OFFSET ?`;
        
        // Gabungkan parameter filter dan paginasi [..., limit, offset]
        const finalQueryParams = [...queryParams, limit, offset];
        
        const [rows] = await db.execute(dataQuery, finalQueryParams);

        // 5. Response Sukses
        res.status(200).json({
            status: 'success',
            pagination: {
                totalItems,
                totalPages,
                currentPage: pageNumber,
                itemsPerPage: limit
            },
            data: rows
        });

    } catch (error) {
        console.error("Error fetching filtered/paginated products:", error);
        res.status(500).send({ message: "Gagal mengambil daftar produk dengan filter." });
    }
};

// --- . STOED PROCEDURE (Soal 10) ---
exports.getTopSellingProducts = async (req, res) => {
    try {
        // Panggil Stored Procedure 'get_top_product'
        // MySQL2 mengembalikan array bersarang,ambil elemen pertama dari array 'rows'.
        const [rows] = await db.execute('CALL get_top_product()');
        
        // Cek jika prosedur mengembalikan data kosong atau null
        if (!rows || !rows[0] || rows[0].length === 0) {
             return res.status(404).json({ message: "Data 5 produk terlaris tidak ditemukan. Pastikan data penjualan sudah ada." });
        }

        // rows[0] berisi data yang sebenarnya
        res.status(200).json(rows[0]);

    } catch (error) {
        console.error("Error executing stored procedure get_top_product:", error);
        // Error code 1305
        if (error.code === 'ER_SP_DOES_NOT_EXIST') {
            return res.status(500).send({ message: "Error: Stored Procedure 'get_top_product' tidak ditemukan di database. Pastikan sudah dibuat di phpMyAdmin." });
        }
        res.status(500).send({ message: "Gagal mengambil data produk terlaris dari stored procedure." });
    }
};

// --- STOED PROCEDURE DENGAN TRANSAKSI (Soal 11) ---
exports.createSalesTransaction = async (req, res) => {
    // Ambil input dari body: sales_code, product_code, quantity
    const { sales_code, product_code, quantity } = req.body; 

    // Validasi dasar
    if (!sales_code || !product_code || !quantity || quantity <= 0) {
        return res.status(400).send({ message: "sales_code, product_code, dan quantity (harus > 0) wajib diisi." });
    }

    try {
        // Panggil Stored Procedure Transaksional
        // SP ini akan menjalankan INSERT ke 'sales' dan UPDATE 'produk' (stok) secara atomik.
        await db.execute(
            'CALL create_sales_transaction(?, ?, ?)', 
            [sales_code, product_code, quantity]
        );
        
        // Jika tidak ada error dari SP, transaksi berhasil
        res.status(201).send({ 
            status: 'success', 
            message: `Transaksi penjualan ${sales_code} berhasil dicatat dan stok produk ${product_code} telah dikurangi sebanyak ${quantity}.` 
        });

    } catch (error) {
        console.error("Error executing sales transaction SP:", error);
        
        // Cek error khusus dari SIGNAL SQLSTATE (kode 45000) yang kita tentukan di SP
        if (error.sqlState === '45000') {
            // Mengambil pesan error khusus dari SP (misal: "Stok produk tidak mencukupi.")
            return res.status(400).send({ message: error.message });
        }
        
        // Error lain 
        res.status(500).send({ message: "Gagal memproses transaksi penjualan karena masalah server atau database." });
    }

};
