import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { Product } from '../models/product.interface';

@Injectable({
  providedIn: 'root'
})
export class SQLiteService {
  private db: any = null;
  private sqlite3: any = null;
  private initialized = false;
  private usingOPFS = false; // Track if we're using OPFS for persistent storage
  private productsSubject = new BehaviorSubject<Product[]>([]);
  public products$ = this.productsSubject.asObservable();

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      this.initializeDatabase();
    } else {
      // On server, just initialize with empty data
      this.initialized = true;
      this.productsSubject.next([]);
    }
  }

  private async initializeDatabase(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      console.log('Starting SQLite initialization...');

      // Import SQLite WASM for persistent database with OPFS support
      const sqlite3InitModule = (await import('@sqlite.org/sqlite-wasm')).default;
      console.log('SQLite module imported successfully');

      this.sqlite3 = await sqlite3InitModule({
        print: console.log,
        printErr: console.error,
        locateFile: (file: string) => {
          console.log('Locating file:', file);
          // Use absolute path from the app root
          if (file === 'sqlite3.wasm') {
            const path = './assets/sqlite/sqlite3.wasm';
            console.log('WASM path:', path);
            return path;
          }
          return file;
        }
      });
      console.log('SQLite WASM initialized successfully');

      // Create persistent database file using OPFS (Origin Private File System)
      const dbFilename = 'file:products.db?vfs=opfs';
      try {
        console.log('Attempting to create OPFS database...');
        this.db = new this.sqlite3.oo1.DB(dbFilename, 'cw');
        this.usingOPFS = true; // Successfully created OPFS database
        console.log('✅ Created persistent SQLite database:', dbFilename);
      } catch (opfsError) {
        // Fallback to in-memory database if OPFS is not available
        console.warn('❌ OPFS not available, using in-memory database:', opfsError);
        this.db = new this.sqlite3.oo1.DB();
        this.usingOPFS = false; // Using in-memory database
        console.log('✅ Created in-memory SQLite database');
      }

      console.log('Creating tables...');
      // Create tables and seed data
      this.createTables();
      console.log('Seeding database...');
      this.seedDatabase();
      this.initialized = true;
      console.log('Loading products...');
      this.loadProducts();
      console.log('✅ SQLite service fully initialized');
    } catch (error) {
      console.error('Failed to initialize SQLite database:', error);
      this.initialized = true; // Set as initialized to prevent hanging
      this.productsSubject.next([]);
    }
  }

  private createTables(): void {
    if (!this.db) return;

    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        price REAL NOT NULL,
        description TEXT,
        category TEXT,
        image TEXT,
        rating_rate REAL,
        rating_count INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
      CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
    `;

    try {
      this.db.exec(createTableSQL);
    } catch (error) {
      console.error('Failed to create tables:', error);
    }
  }

  private seedDatabase(): void {
    if (!this.db) return;

    try {
      // Check if we already have data
      const countResult = this.db.exec('SELECT COUNT(*) as count FROM products');
      const count = countResult[0]?.values?.[0]?.[0] || 0;

      if (count > 0) {
        return; // Already seeded
      }

      // Seed with sample products
      const seedProducts = [
        {
          title: 'Premium Wireless Headphones',
          price: 199.99,
          description: 'High-quality noise-cancelling wireless headphones with premium sound',
          category: 'electronics',
          image: 'https://via.placeholder.com/300x300/1f77b4/fff?text=Headphones',
          rating_rate: 4.5,
          rating_count: 120
        },
        {
          title: 'Classic Cotton T-Shirt',
          price: 24.99,
          description: 'Comfortable 100% cotton t-shirt in various colors and sizes',
          category: 'clothing',
          image: 'https://via.placeholder.com/300x300/ff7f0e/fff?text=T-Shirt',
          rating_rate: 4.2,
          rating_count: 85
        },
        {
          title: 'Smart Coffee Maker',
          price: 149.99,
          description: 'WiFi-enabled coffee maker with programmable brewing schedules',
          category: 'home',
          image: 'https://via.placeholder.com/300x300/2ca02c/fff?text=Coffee',
          rating_rate: 4.7,
          rating_count: 200
        },
        {
          title: 'Ergonomic Office Chair',
          price: 299.99,
          description: 'Adjustable office chair with lumbar support and mesh backing',
          category: 'furniture',
          image: 'https://via.placeholder.com/300x300/d62728/fff?text=Chair',
          rating_rate: 4.3,
          rating_count: 150
        }
      ];

      for (const product of seedProducts) {
        this.db.exec({
          sql: `INSERT INTO products (title, price, description, category, image, rating_rate, rating_count)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          bind: [
            product.title,
            product.price,
            product.description,
            product.category,
            product.image,
            product.rating_rate,
            product.rating_count
          ]
        });
      }
    } catch (error) {
      console.error('Failed to seed database:', error);
    }
  }

  private loadProducts(): void {
    if (!isPlatformBrowser(this.platformId) || !this.db) return;

    try {
      const results = this.db.exec('SELECT * FROM products ORDER BY id');
      const products: Product[] = [];

      if (results.length > 0 && results[0].values) {
        for (const row of results[0].values) {
          products.push({
            id: row[0] as number,
            title: row[1] as string,
            price: row[2] as number,
            description: row[3] as string,
            category: row[4] as string,
            image: row[5] as string,
            rating: {
              rate: row[6] as number,
              count: row[7] as number
            }
          });
        }
      }

      this.productsSubject.next(products);
    } catch (error) {
      console.error('Failed to load products:', error);
      this.productsSubject.next([]);
    }
  }

  private async waitForInitialization(): Promise<void> {
    while (!this.initialized) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  async getAllProducts(): Promise<Product[]> {
    await this.waitForInitialization();
    return this.productsSubject.value;
  }

  async getProduct(id: number): Promise<Product | null> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) return null;

    try {
      const results = this.db.exec({
        sql: 'SELECT * FROM products WHERE id = ?',
        bind: [id]
      });

      if (results.length > 0 && results[0].values && results[0].values.length > 0) {
        const row = results[0].values[0];

        return {
          id: row[0] as number,
          title: row[1] as string,
          price: row[2] as number,
          description: row[3] as string,
          category: row[4] as string,
          image: row[5] as string,
          rating: {
            rate: row[6] as number,
            count: row[7] as number
          }
        };
      }

      return null;
    } catch (error) {
      console.error('Failed to get product:', error);
      return null;
    }
  }

  async addProduct(product: Omit<Product, 'id'>): Promise<Product> {
    console.log('🔵 addProduct called with:', product);

    await this.waitForInitialization();
    console.log('🔵 Initialization complete. Database status:', {
      initialized: this.initialized,
      hasDb: !!this.db,
      usingOPFS: this.usingOPFS
    });

    if (!isPlatformBrowser(this.platformId) || !this.db) {
      const error = 'Database not initialized';
      console.error('❌ addProduct failed:', error);
      throw new Error(error);
    }

    try {
      const insertSql = `INSERT INTO products (title, price, description, category, image, rating_rate, rating_count)
              VALUES (?, ?, ?, ?, ?, ?, ?)`;
      const bindValues = [
        product.title,
        product.price,
        product.description || '',
        product.category || '',
        product.image || '',
        product.rating?.rate || 0,
        product.rating?.count || 0
      ];

      console.log('🔵 Executing insert SQL:', insertSql);
      console.log('🔵 With values:', bindValues);

      this.db.exec({
        sql: insertSql,
        bind: bindValues
      });

      console.log('✅ Insert executed successfully');

      // Get the inserted product's ID using SQLite WASM API
      let newId: number;
      try {
        // Method 1: Use selectValue which is designed for single values
        newId = this.db.selectValue('SELECT last_insert_rowid()') as number;
        console.log('🔵 Got ID using selectValue:', newId);
      } catch (error) {
        console.log('⚠️ selectValue failed, trying selectValues:', error);
        try {
          // Method 2: Use selectValues for array of values
          const values = this.db.selectValues('SELECT last_insert_rowid()');
          newId = values[0] as number;
          console.log('🔵 Got ID using selectValues:', newId);
        } catch (error2) {
          console.log('⚠️ selectValues failed, using timestamp fallback:', error2);
          // Fallback: use timestamp-based ID
          newId = Math.floor(Date.now() / 1000);
        }
      }

      console.log('🔵 Final product ID:', newId);

      this.loadProducts();

      const newProduct = {
        id: newId,
        ...product
      };

      console.log('✅ Product added successfully:', newProduct);
      return newProduct;
    } catch (error) {
      console.error('Failed to add product:', error);
      throw error;
    }
  }

  async updateProduct(id: number, updates: Partial<Product>): Promise<Product | null> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) return null;

    try {
      const existingProduct = await this.getProduct(id);
      if (!existingProduct) return null;

      const updatedProduct = { ...existingProduct, ...updates };

      this.db.exec({
        sql: `UPDATE products
              SET title = ?, price = ?, description = ?, category = ?, image = ?, rating_rate = ?, rating_count = ?
              WHERE id = ?`,
        bind: [
          updatedProduct.title,
          updatedProduct.price,
          updatedProduct.description,
          updatedProduct.category,
          updatedProduct.image,
          updatedProduct.rating.rate,
          updatedProduct.rating.count,
          id
        ]
      });

      this.loadProducts();
      return updatedProduct;
    } catch (error) {
      console.error('Failed to update product:', error);
      return null;
    }
  }

  async deleteProduct(id: number): Promise<boolean> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) return false;

    try {
      this.db.exec({
        sql: 'DELETE FROM products WHERE id = ?',
        bind: [id]
      });

      this.loadProducts();
      return true;
    } catch (error) {
      console.error('Failed to delete product:', error);
      return false;
    }
  }

  async clearAllProducts(): Promise<void> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) return;

    try {
      this.db.exec('DELETE FROM products');
      this.loadProducts();
    } catch (error) {
      console.error('Failed to clear all products:', error);
    }
  }

  async importProducts(products: Product[]): Promise<void> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) return;

    try {
      // Clear existing products
      await this.clearAllProducts();

      // Insert new products
      for (const product of products) {
        this.db.exec({
          sql: `INSERT INTO products (id, title, price, description, category, image, rating_rate, rating_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          bind: [
            product.id,
            product.title,
            product.price,
            product.description || '',
            product.category || '',
            product.image || '',
            product.rating?.rate || 0,
            product.rating?.count || 0
          ]
        });
      }

      this.loadProducts();
    } catch (error) {
      console.error('Failed to import products:', error);
      throw error;
    }
  }

  async getDatabaseStats(): Promise<{
    productCount: number;
    databaseSize: number;
    lastModified: string;
    databaseType: string;
  }> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) {
      return {
        productCount: 0,
        databaseSize: 0,
        lastModified: 'Unknown',
        databaseType: 'None (Server-side)'
      };
    }

    try {
      const countResult = this.db.exec('SELECT COUNT(*) as count FROM products');
      const productCount = countResult[0]?.values?.[0]?.[0] as number || 0;

      // Check if we're using persistent storage using our tracked flag
      const isPersistent = this.usingOPFS;

      // Estimate database size (rough calculation)
      const products = await this.getAllProducts();
      const jsonString = JSON.stringify(products);
      const databaseSize = new Blob([jsonString]).size;

      return {
        productCount,
        databaseSize,
        lastModified: new Date().toISOString(),
        databaseType: isPersistent ? 'Persistent (OPFS)' : 'In-Memory'
      };
    } catch (error) {
      console.error('Failed to get database stats:', error);
      return {
        productCount: 0,
        databaseSize: 0,
        lastModified: 'Error',
        databaseType: 'Unknown'
      };
    }
  }

  // Execute raw SQL queries
  async executeQuery(sql: string): Promise<any[]> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) {
      throw new Error('Database not initialized');
    }

    try {
      const results = this.db.exec(sql);

      // Format results for display
      if (results.length === 0) {
        return [];
      }

      const result = results[0];
      if (!result.columns || !result.values) {
        return [];
      }

      // Convert to array of objects
      return result.values.map((row: any[]) => {
        const obj: any = {};
        result.columns.forEach((col: string, index: number) => {
          obj[col] = row[index];
        });
        return obj;
      });
    } catch (error) {
      console.error('Failed to execute query:', error);
      throw error;
    }
  }

  // Diagnostic method to check database status
  getDiagnosticInfo(): {
    initialized: boolean;
    hasDatabase: boolean;
    usingOPFS: boolean;
    sqlite3Available: boolean;
    error?: string;
  } {
    try {
      return {
        initialized: this.initialized,
        hasDatabase: !!this.db,
        usingOPFS: this.usingOPFS,
        sqlite3Available: !!this.sqlite3,
        error: undefined
      };
    } catch (error) {
      return {
        initialized: false,
        hasDatabase: false,
        usingOPFS: false,
        sqlite3Available: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
