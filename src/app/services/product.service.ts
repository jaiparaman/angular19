import { Injectable } from '@angular/core';
import { Observable, from, delay } from 'rxjs';
import { Product } from '../models/product.interface';
import { SQLiteService } from './sqlite.service';

@Injectable({
  providedIn: 'root'
})
export class ProductService {

  constructor(private sqliteService: SQLiteService) { }

  /**
   * Get a single product by ID
   * Returns Observable to maintain compatibility with existing components
   */
  getProduct(id: number): Observable<Product> {
    return from(
      this.sqliteService.getProduct(id).then(product => {
        if (!product) {
          // Create a placeholder product for SSR or when product not found
          return {
            id: id,
            title: 'Product not found',
            price: 0,
            description: 'This product could not be found in the database.',
            category: 'unknown',
            image: 'https://via.placeholder.com/300x300/cccccc/666?text=Not+Found',
            rating: { rate: 0, count: 0 }
          } as Product;
        }
        return product;
      })
    ).pipe(
      delay(300) // Simulate network delay
    );
  }

  /**
   * Get all products
   * Returns Observable to maintain compatibility with existing components
   */
  getAllProducts(): Observable<Product[]> {
    return from(
      this.sqliteService.getAllProducts()
    ).pipe(
      delay(300) // Simulate network delay
    );
  }

  /**
   * Create a new product
   * Returns Observable to maintain compatibility with existing components
   */
  createProduct(product: Omit<Product, 'id'>): Observable<Product> {
    return from(
      this.sqliteService.addProduct(product)
    ).pipe(
      delay(500) // Slightly longer delay for create operation
    );
  }

  /**
   * Update an existing product
   */
  updateProduct(id: number, updates: Partial<Omit<Product, 'id'>>): Observable<Product> {
    return from(
      this.sqliteService.updateProduct(id, updates).then(product => {
        if (!product) {
          throw new Error(`Product with ID ${id} not found`);
        }
        return product;
      })
    ).pipe(
      delay(400) // Simulate network delay
    );
  }

  /**
   * Delete a product
   */
  deleteProduct(id: number): Observable<boolean> {
    return from(
      this.sqliteService.deleteProduct(id)
    ).pipe(
      delay(300) // Simulate network delay
    );
  }

  /**
   * Get products as a reactive stream (useful for real-time updates)
   */
  getProductsStream(): Observable<Product[]> {
    return this.sqliteService.products$;
  }
}
