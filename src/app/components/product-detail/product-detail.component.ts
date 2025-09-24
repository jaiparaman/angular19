import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.interface';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-product-detail',
  imports: [CommonModule],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.css'
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  // Using Angular 19 signals for reactive state management
  product = signal<Product | null>(null);
  loading = signal<boolean>(true);
  error = signal<string>('');

  private routeSubscription?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private productService: ProductService
  ) {}

  ngOnInit(): void {
    // Subscribe to route parameter changes
    this.routeSubscription = this.route.params.subscribe(params => {
      this.loadProduct();
    });
  }

  ngOnDestroy(): void {
    // Clean up subscription
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe();
    }
  }

  loadProduct(): void {
    this.loading.set(true);
    this.error.set('');

    // Get product ID from current route parameter (default to 1 for demo)
    const productId = Number(this.route.snapshot.paramMap.get('id')) || 1;

    this.productService.getProduct(productId).subscribe({
      next: (product) => {
        this.product.set(product);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set('Failed to load product details');
        this.loading.set(false);
        console.error('Error loading product:', err);
      }
    });
  }

  // Helper method to generate star rating
  getStarArray(rating: number): boolean[] {
    return Array(5).fill(false).map((_, index) => index < Math.round(rating));
  }
}
