import { Routes } from '@angular/router';
import { ProductDetailComponent } from './components/product-detail/product-detail.component';
import { AddProductComponent } from './components/add-product/add-product.component';
import { DataManagementComponent } from './components/data-management/data-management.component';

export const routes: Routes = [
  { path: '', redirectTo: '/data-management', pathMatch: 'full' },
  { path: 'add-product', component: AddProductComponent },
  { path: 'data-management', component: DataManagementComponent },
  { path: 'product/:id', component: ProductDetailComponent },
  { path: '**', redirectTo: '/data-management' } // Fallback route
];
