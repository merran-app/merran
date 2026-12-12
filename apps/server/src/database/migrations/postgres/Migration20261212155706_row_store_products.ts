import { Migration } from '@mikro-orm/migrations';

export class Migration20261212155706_row_store_products extends Migration {

  override name = 'Migration20261212155706_row_store_products';

  override up(): void | Promise<void> {
    this.addSql(`alter table "shopping_items" add "products" jsonb null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "shopping_items" drop column "products";`);
  }

}
