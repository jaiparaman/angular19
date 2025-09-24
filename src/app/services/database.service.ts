import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { Product } from '../models/product.interface';

interface DatabaseSchema {
  products: Product[];
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private readonly DB_NAME = 'TutorialAppDB';
  private readonly DB_VERSION = 1;
  private readonly STORE_NAME = 'products';

  private db: IDBDatabase | null = null;
  private initialized = false;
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

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onerror = () => {
        console.error('Database failed to open:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        this.initialized = true;
        this.loadProducts();
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object store for products
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          const store = db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('price', 'price', { unique: false });
        }

        // Seed initial data after upgrade
        request.onsuccess = () => {
          this.db = request.result;
          this.seedDatabase();
          this.initialized = true;
          this.loadProducts();
          resolve();
        };
      };
    });
  }

  private async seedDatabase(): Promise<void> {
    if (!this.db) return;

    const seedProducts: Product[] = [
      {
        id: 1,
        title: 'Premium Headphones',
        price: 99.99,
        description: 'High-quality wireless headphones with noise cancellation',
        category: 'electronics',
        image: 'https://via.placeholder.com/300x300/1f77b4/fff?text=Headphones',
        rating: { rate: 4.5, count: 120 }
      },
      {
        id: 2,
        title: 'Classic T-Shirt',
        price: 29.99,
        description: 'Comfortable cotton t-shirt in various colors',
        category: 'clothing',
        image: 'https://via.placeholder.com/300x300/ff7f0e/fff?text=T-Shirt',
        rating: { rate: 4.2, count: 85 }
      },
      {
        id: 3,
        title: 'Coffee Maker',
        price: 149.99,
        description: 'Automatic drip coffee maker with programmable timer',
        category: 'home',
        image: 'https://via.placeholder.com/300x300/2ca02c/fff?text=Coffee',
        rating: { rate: 4.7, count: 200 }
      }
    ];

    const transaction = this.db.transaction([this.STORE_NAME], 'readwrite');
    const store = transaction.objectStore(this.STORE_NAME);

    for (const product of seedProducts) {
      store.add(product);
    }
  }

  private async loadProducts(): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !this.db) return;

    const transaction = this.db.transaction([this.STORE_NAME], 'readonly');
    const store = transaction.objectStore(this.STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const products = request.result as Product[];
      this.productsSubject.next(products);
    };

    request.onerror = () => {
      console.error('Failed to load products:', request.error);
      this.productsSubject.next([]);
    };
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

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readonly');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        console.error('Failed to get product:', request.error);
        reject(request.error);
      };
    });
  }

  async addProduct(product: Omit<Product, 'id'>): Promise<Product> {
    await this.waitForInitialization();
    if (!isPlatformBrowser(this.platformId) || !this.db) {
      throw new Error('Database not initialized');
    }

    // Generate new ID
    const nextId = await this.getNextId();
    const newProduct: Product = { id: nextId, ...product };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.add(newProduct);

      request.onsuccess = () => {
        this.loadProducts();
        resolve(newProduct);
      };

      request.onerror = () => {
        console.error('Failed to add product:', request.error);
        reject(request.error);
      };
    });
  }

  async updateProduct(id: number, updates: Partial<Product>): Promise<Product | null> {
    await this.waitForInitialization();
    if (!this.db) return null;

    const existingProduct = await this.getProduct(id);
    if (!existingProduct) return null;

    const updatedProduct = { ...existingProduct, ...updates, id };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.put(updatedProduct);

      request.onsuccess = () => {
        this.loadProducts();
        resolve(updatedProduct);
      };

      request.onerror = () => {
        console.error('Failed to update product:', request.error);
        reject(request.error);
      };
    });
  }

  async deleteProduct(id: number): Promise<boolean> {
    await this.waitForInitialization();
    if (!this.db) return false;

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        this.loadProducts();
        resolve(true);
      };

      request.onerror = () => {
        console.error('Failed to delete product:', request.error);
        resolve(false);
      };
    });
  }

  async clearAllProducts(): Promise<void> {
    await this.waitForInitialization();
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => {
        this.loadProducts();
        resolve();
      };

      request.onerror = () => {
        console.error('Failed to clear products:', request.error);
        reject(request.error);
      };
    });
  }

  async importProducts(products: Product[]): Promise<void> {
    await this.waitForInitialization();
    if (!this.db) return;

    // Clear existing products first
    await this.clearAllProducts();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);

      let completed = 0;
      const total = products.length;

      if (total === 0) {
        resolve();
        return;
      }

      products.forEach(product => {
        const request = store.add(product);

        request.onsuccess = () => {
          completed++;
          if (completed === total) {
            this.loadProducts();
            resolve();
          }
        };

        request.onerror = () => {
          console.error('Failed to import product:', request.error);
          reject(request.error);
        };
      });
    });
  }

  async getDatabaseStats(): Promise<{
    productCount: number;
    databaseSize: number;
    lastModified: string;
  }> {
    await this.waitForInitialization();

    const products = await this.getAllProducts();
    const productCount = products.length;

    // Estimate database size (rough calculation)
    const jsonString = JSON.stringify(products);
    const databaseSize = new Blob([jsonString]).size;

    return {
      productCount,
      databaseSize,
      lastModified: new Date().toISOString()
    };
  }

  // Query-like methods
  async getProductsByCategory(category: string): Promise<Product[]> {
    await this.waitForInitialization();
    if (!this.db) return [];

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readonly');
      const store = transaction.objectStore(this.STORE_NAME);
      const index = store.index('category');
      const request = index.getAll(category);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        console.error('Failed to get products by category:', request.error);
        reject(request.error);
      };
    });
  }

  async getProductsByPriceRange(minPrice: number, maxPrice: number): Promise<Product[]> {
    const products = await this.getAllProducts();
    return products.filter(p => p.price >= minPrice && p.price <= maxPrice);
  }

  private async getNextId(): Promise<number> {
    const products = await this.getAllProducts();
    if (products.length === 0) return 1;
    return Math.max(...products.map(p => p.id)) + 1;
  }

  // Method for executing "queries" (simulated for compatibility)
  async executeQuery(query: string): Promise<any> {
    await this.waitForInitialization();

    // Simple query parser for demo purposes
    const lowerQuery = query.toLowerCase().trim();

    if (lowerQuery.startsWith('select * from products')) {
      return await this.getAllProducts();
    }

    if (lowerQuery.includes('where category =')) {
      const match = query.match(/category\s*=\s*['"](.*?)['"]/i);
      if (match) {
        return await this.getProductsByCategory(match[1]);
      }
    }

    if (lowerQuery.includes('where price >')) {
      const match = query.match(/price\s*>\s*(\d+(?:\.\d+)?)/i);
      if (match) {
        const minPrice = parseFloat(match[1]);
        return await this.getProductsByPriceRange(minPrice, Infinity);
      }
    }

    if (lowerQuery.includes('count(*)')) {
      const products = await this.getAllProducts();
      return [{ 'count(*)': products.length }];
    }

    throw new Error(`Query not supported: ${query}. Try: SELECT * FROM products, SELECT * FROM products WHERE category = 'electronics', or SELECT COUNT(*) FROM products`);
  }
}
