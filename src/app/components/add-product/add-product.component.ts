import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.interface';

@Component({
  selector: 'app-add-product',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './add-product.component.html',
  styleUrl: './add-product.component.css'
})
export class AddProductComponent {
  // Angular 19 signals for reactive state
  loading = signal<boolean>(false);
  success = signal<boolean>(false);
  error = signal<string>('');

  productForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private productService: ProductService,
    private router: Router
  ) {
    // Initialize reactive form with validation
    this.productForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(3)]],
      price: [0.1, [Validators.required, Validators.min(0.01)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      category: ['', [Validators.required]],
      image: ['', [Validators.required, Validators.pattern(/^https?:\/\/.+\..+/)]]
    });
  }

  // Helper method to get form control errors
  getFieldError(fieldName: string): string {
    const field = this.productForm.get(fieldName);
    if (field && field.errors && field.touched) {
      if (field.errors['required']) return `${fieldName} is required`;
      if (field.errors['minlength']) return `${fieldName} must be at least ${field.errors['minlength'].requiredLength} characters`;
      if (field.errors['min']) return `${fieldName} must be greater than ${field.errors['min'].min}`;
      if (field.errors['pattern']) return `Please enter a valid URL`;
    }
    return '';
  }

  onSubmit(): void {
    if (this.productForm.valid) {
      this.loading.set(true);
      this.error.set('');
      this.success.set(false);

      // Create product object from form data
      const productData: Omit<Product, 'id'> = {
        ...this.productForm.value,
        rating: { rate: 0, count: 0 } // Default rating for new products
      };

      this.productService.createProduct(productData).subscribe({
        next: (createdProduct) => {
          this.loading.set(false);
          this.success.set(true);
          console.log('Product created successfully:', createdProduct);

          // Reset form and show success message
          this.productForm.reset();

          // Navigate to the created product after a delay
          setTimeout(() => {
            this.router.navigate(['/product', createdProduct.id]);
          }, 2000);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set('Failed to create product. Please try again.');
          console.error('Error creating product:', err);
        }
      });
    } else {
      // Mark all fields as touched to show validation errors
      Object.keys(this.productForm.controls).forEach(key => {
        this.productForm.get(key)?.markAsTouched();
      });
    }
  }

  onReset(): void {
    this.productForm.reset({
      title: '',
      price: 0.1,
      description: '',
      category: '',
      image: ''
    });
    this.error.set('');
    this.success.set(false);
  }
}
