"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export interface CartItem {
  id: string;
  title: string;
  seller: string;
  price: number;
  quantity: number;
  image: string;
  variant?: string;
  isRental?: boolean;
  rentalDays?: number;
  depositAmount?: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  totalCount: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: CartItem) => void;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
}

const INITIAL_ITEMS: CartItem[] = [
  {
    id: "tw-carbon-pit-tee-L",
    title: "TW Carbon Pit Tee",
    seller: "Official TW • Jakarta",
    price: 225000,
    quantity: 1,
    image: "/images/shop/image_1.png",
    variant: "Size L",
  },
  {
    id: "t-motor-f60-pro-v-1950",
    title: "T-Motor F60 Pro V 1950KV",
    seller: "@VortexFPV • Bandung",
    price: 450000,
    quantity: 1,
    image: "/images/product/image_1.png",
    variant: "Used • Like New",
  },
];

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(INITIAL_ITEMS);
  const [isOpen, setIsOpen] = useState(false);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const addItem = (incoming: CartItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === incoming.id);
      if (existing) {
        return prev.map((i) =>
          i.id === incoming.id ? { ...i, quantity: i.quantity + incoming.quantity } : i
        );
      }
      return [...prev, incoming];
    });
    setIsOpen(true);
  };

  const updateQty = (id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        totalCount,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQty,
        removeItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
