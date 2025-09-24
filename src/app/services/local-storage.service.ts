import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Product } from '../models/product.interface';

@Injectable({
  providedIn: 'root'
})
export class LocalStorageService {
  private readonly STORAGE_KEY = 'tutorial-app-products';
  private readonly COUNTER_KEY = 'tutorial-app-id-counter';

  // BehaviorSubject to emit changes to subscribers
  private productsSubject = new BehaviorSubject<Product[]>(this.getAllProductsFromStorage());

  constructor() {
    // Initialize with seed data if no products exist
    this.initializeWithSeedData();
  }

  /**
   * Get all products as Observable for reactive programming
   */
  getAllProducts$(): Observable<Product[]> {
    return this.productsSubject.asObservable();
  }

  /**
   * Get all products synchronously from localStorage
   */
  getAllProductsFromStorage(): Product[] {
    try {
      const productsJson = localStorage.getItem(this.STORAGE_KEY);
      return productsJson ? JSON.parse(productsJson) : [];
    } catch (error) {
      console.error('Error reading products from localStorage:', error);
      return [];
    }
  }

  /**
   * Get a single product by ID
   */
  getProductById(id: number): Product | null {
    const products = this.getAllProductsFromStorage();
    return products.find(product => product.id === id) || null;
  }

  /**
   * Save all products to localStorage and emit changes
   */
  private saveProductsToStorage(products: Product[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(products));
      this.productsSubject.next(products);
    } catch (error) {
      console.error('Error saving products to localStorage:', error);
      throw new Error('Failed to save product data');
    }
  }

  /**
   * Add a new product
   */
  addProduct(productData: Omit<Product, 'id'>): Product {
    const products = this.getAllProductsFromStorage();
    const newId = this.getNextId();

    const newProduct: Product = {
      id: newId,
      ...productData
    };

    products.push(newProduct);
    this.saveProductsToStorage(products);

    return newProduct;
  }

  /**
   * Update an existing product
   */
  updateProduct(id: number, updates: Partial<Omit<Product, 'id'>>): Product | null {
    const products = this.getAllProductsFromStorage();
    const productIndex = products.findIndex(p => p.id === id);

    if (productIndex === -1) {
      return null;
    }

    products[productIndex] = { ...products[productIndex], ...updates };
    this.saveProductsToStorage(products);

    return products[productIndex];
  }

  /**
   * Delete a product
   */
  deleteProduct(id: number): boolean {
    const products = this.getAllProductsFromStorage();
    const filteredProducts = products.filter(p => p.id !== id);

    if (filteredProducts.length === products.length) {
      return false; // Product not found
    }

    this.saveProductsToStorage(filteredProducts);
    return true;
  }

  /**
   * Get next available ID
   */
  private getNextId(): number {
    const currentCounter = parseInt(localStorage.getItem(this.COUNTER_KEY) || '0', 10);
    const products = this.getAllProductsFromStorage();

    // Ensure we don't have ID conflicts
    const maxExistingId = products.length > 0
      ? Math.max(...products.map(p => p.id))
      : 0;

    const nextId = Math.max(currentCounter + 1, maxExistingId + 1);
    localStorage.setItem(this.COUNTER_KEY, nextId.toString());

    return nextId;
  }

  /**
   * Initialize with seed data if no products exist
   */
  private initializeWithSeedData(): void {
    const existingProducts = this.getAllProductsFromStorage();

    if (existingProducts.length === 0) {
      const seedProducts: Product[] = [
        {
          id: 1,
          title: "Fjallraven - Foldsack No. 1 Backpack, Fits 15 Laptops",
          price: 109.95,
          description: "Your perfect pack for everyday use and walks in the forest. Stash your laptop (up to 15 inches) in the padded sleeve, your everyday",
          category: "men's clothing",
          image: "https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg",
          rating: { rate: 3.9, count: 120 }
        },
        {
          id: 2,
          title: "Mens Casual Premium Slim Fit T-Shirts",
          price: 22.3,
          description: "Slim-fitting style, contrast raglan long sleeve, three-button henley placket, light weight & soft fabric for breathable and comfortable wearing.",
          category: "men's clothing",
          image: "https://fakestoreapi.com/img/71-3HjGNDUL._AC_SY879._SX._UX._SY._UY_.jpg",
          rating: { rate: 4.1, count: 259 }
        },
        {
          id: 3,
          title: "Mens Cotton Jacket",
          price: 55.99,
          description: "Great outerwear jackets for Spring/Autumn/Winter, suitable for many occasions, such as working, hiking, camping, mountain/rock climbing, cycling, traveling or other outdoors.",
          category: "men's clothing",
          image: "https://fakestoreapi.com/img/71li-ujtlUL._AC_UX679_.jpg",
          rating: { rate: 4.7, count: 500 }
        }
      ];

      this.saveProductsToStorage(seedProducts);
      localStorage.setItem(this.COUNTER_KEY, '3');
    }
  }

  /**
   * Clear all products (useful for testing)
   */
  clearAllProducts(): void {
    localStorage.removeItem(this.STORAGE_KEY);
    localStorage.removeItem(this.COUNTER_KEY);
    this.productsSubject.next([]);
  }

  /**
   * Export products as JSON
   */
  exportProducts(): string {
    return JSON.stringify(this.getAllProductsFromStorage(), null, 2);
  }

  /**
   * Import products from JSON
   */
  importProducts(jsonData: string): boolean {
    try {
      const products = JSON.parse(jsonData) as Product[];

      // Validate that all products have required properties
      if (!Array.isArray(products)) {
        throw new Error('Data must be an array');
      }

      for (const product of products) {
        if (!product.id || !product.title || !product.price || !product.category) {
          throw new Error('Invalid product data structure');
        }
      }

      this.saveProductsToStorage(products);

      // Update counter to highest ID + 1
      const maxId = products.length > 0 ? Math.max(...products.map(p => p.id)) : 0;
      localStorage.setItem(this.COUNTER_KEY, maxId.toString());

      return true;
    } catch (error) {
      console.error('Error importing products:', error);
      return false;
    }
  }

  /**
   * Get storage usage information
   */
  getStorageInfo(): { used: number; available: number; percentage: number } {
    try {
      const totalStorage = 5 * 1024 * 1024; // 5MB typical localStorage limit
      const usedStorage = new Blob([JSON.stringify(localStorage)]).size;

      return {
        used: usedStorage,
        available: totalStorage - usedStorage,
        percentage: (usedStorage / totalStorage) * 100
      };
    } catch (error) {
      return { used: 0, available: 0, percentage: 0 };
    }
  }
}
