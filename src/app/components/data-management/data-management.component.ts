import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SQLiteService } from '../../services/sqlite.service';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.interface';

@Component({
  selector: 'app-data-management',
  imports: [CommonModule],
  templateUrl: './data-management.component.html',
  styleUrl: './data-management.component.css'
})
export class DataManagementComponent {
  // Angular 19 signals
  products = signal<Product[]>([]);
  loading = signal<boolean>(false);
  message = signal<string>('');
  storageInfo = signal<{
    productCount: number;
    storageUsed: string;
    lastModified: string;
    databaseType: string;
  } | null>(null);
  queryResult = signal<any>(null);
  diagnosticInfo = signal<any>(null);

  constructor(
    private sqliteService: SQLiteService,
    private productService: ProductService
  ) {
    this.loadProducts();
    this.updateStorageInfo();
    this.loadDiagnosticInfo();
  }

  loadProducts(): void {
    this.productService.getAllProducts().subscribe({
      next: (products) => {
        this.products.set(products);
      },
      error: (err) => {
        this.message.set('Error loading products');
        console.error(err);
      }
    });
  }

  async updateStorageInfo(): Promise<void> {
    try {
      const stats = await this.sqliteService.getDatabaseStats();
      this.storageInfo.set({
        productCount: stats.productCount,
        storageUsed: `${(stats.databaseSize / 1024).toFixed(2)} KB`,
        lastModified: stats.lastModified,
        databaseType: stats.databaseType
      });
    } catch (error) {
      console.error('Error getting database stats:', error);
    }
  }

  loadDiagnosticInfo(): void {
    try {
      const diagnostic = this.sqliteService.getDiagnosticInfo();
      this.diagnosticInfo.set(diagnostic);
    } catch (error) {
      console.error('Error getting diagnostic info:', error);
    }
  }

  async exportData(): Promise<void> {
    try {
      this.loading.set(true);
      const products = await this.sqliteService.getAllProducts();
      const jsonData = JSON.stringify(products, null, 2);
      this.downloadFile(jsonData, 'products-export.json', 'application/json');
      this.message.set('✅ Products exported successfully!');
      setTimeout(() => this.message.set(''), 3000);
    } catch (error) {
      this.message.set('❌ Error exporting data');
      setTimeout(() => this.message.set(''), 3000);
    } finally {
      this.loading.set(false);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          this.loading.set(true);
          const jsonData = e.target?.result as string;
          const products = JSON.parse(jsonData) as Product[];

          await this.sqliteService.importProducts(products);
          this.message.set('✅ Products imported successfully!');
          this.loadProducts();
          this.updateStorageInfo();
          setTimeout(() => this.message.set(''), 3000);
        } catch (error) {
          console.error(error);
          this.message.set('❌ Error importing data - invalid format');
          setTimeout(() => this.message.set(''), 3000);
        } finally {
          this.loading.set(false);
        }
      };

      reader.readAsText(file);
    }
  }

  async clearAllData(): Promise<void> {
    if (confirm('Are you sure you want to delete ALL products? This action cannot be undone!')) {
      try {
        this.loading.set(true);
        await this.sqliteService.clearAllProducts();
        this.products.set([]);
        this.updateStorageInfo();
        this.message.set('✅ All data cleared!');
        setTimeout(() => this.message.set(''), 3000);
      } catch (error) {
        console.error(error);
        this.message.set('❌ Error clearing data');
        setTimeout(() => this.message.set(''), 3000);
      } finally {
        this.loading.set(false);
      }
    }
  }

  deleteProduct(id: number): void {
    if (confirm('Are you sure you want to delete this product?')) {
      this.productService.deleteProduct(id).subscribe({
        next: (deleted) => {
          if (deleted) {
            this.loadProducts();
            this.updateStorageInfo();
            this.message.set('✅ Product deleted!');
          } else {
            this.message.set('❌ Product not found');
          }
          setTimeout(() => this.message.set(''), 3000);
        },
        error: (err) => {
          this.message.set('❌ Error deleting product');
          setTimeout(() => this.message.set(''), 3000);
        }
      });
    }
  }

  private downloadFile(content: string, filename: string, contentType: string): void {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  formatDate(dateString: string): string {
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return 'Unknown';
    }
  }

  async executeQuery(sql: string): Promise<void> {
    if (!sql.trim()) {
      this.message.set('❌ Please enter a SQL query');
      setTimeout(() => this.message.set(''), 3000);
      return;
    }

    try {
      this.loading.set(true);
      this.queryResult.set(null);
      const results = await this.sqliteService.executeQuery(sql);
      this.queryResult.set(results);
      this.message.set('✅ Query executed successfully');
      setTimeout(() => this.message.set(''), 3000);
    } catch (error: any) {
      console.error('SQL query error:', error);
      this.message.set(`❌ Query error: ${error.message || 'Unknown error'}`);
      setTimeout(() => this.message.set(''), 5000);
    } finally {
      this.loading.set(false);
    }
  }
}
