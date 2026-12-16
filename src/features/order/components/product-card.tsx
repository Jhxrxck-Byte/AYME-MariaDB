import Image from "next/image";
import { withBasePath } from "@/lib/base-path";
import type { MenuItem } from "@/lib/catalog/defaults";
import { formatPrice } from "@/features/order/lib/order-message";
import { QuantityStepper } from "@/features/order/components/quantity-stepper";

type ProductCardProps = {
  product: MenuItem;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
};

export function ProductCard({
  product,
  quantity,
  onQuantityChange,
}: ProductCardProps) {
  return (
    <article className="order-product-card">
      <div className="order-product-image">
        <Image
          src={withBasePath(product.image)}
          alt={product.name}
          fill
          sizes="(max-width: 700px) 76px, (max-width: 1100px) 90px, 110px"
        />
      </div>
      <div className="order-product-copy">
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        <strong>{formatPrice(product.price)}</strong>
      </div>
      <QuantityStepper
        label={product.name}
        quantity={quantity}
        onChange={onQuantityChange}
      />
    </article>
  );
}
