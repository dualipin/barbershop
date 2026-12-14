import { useCallback, useEffect, useState } from 'react';

export type CartItem = {
    product_id: number;
    name: string;
    price: number;
    photo_path: string | null;
    unit: string;
    available_stock: number;
    quantity: number;
};

const STORAGE_KEY = 'barberia_jadhi_cart_v1';
const CART_EVENT = 'jadhi-cart-updated';

export function readCartFromStorage(): CartItem[] {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (item): item is CartItem =>
                typeof item === 'object' &&
                item !== null &&
                typeof item.product_id === 'number' &&
                typeof item.quantity === 'number' &&
                item.quantity > 0,
        );
    } catch {
        return [];
    }
}

export function writeCartToStorage(items: CartItem[]): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(CART_EVENT));
}

export function clearCartStorage(): void {
    writeCartToStorage([]);
}

export function useCart() {
    const [items, setItems] = useState<CartItem[]>(() => readCartFromStorage());

    useEffect(() => {
        const sync = () => setItems(readCartFromStorage());
        window.addEventListener(CART_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(CART_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const addItem = useCallback(
        (product: Omit<CartItem, 'quantity'>, qty = 1) => {
            const current = readCartFromStorage();
            const existing = current.find(
                (i) => i.product_id === product.product_id,
            );
            const maxStock = Math.max(0, product.available_stock);
            if (maxStock <= 0) return;

            let next: CartItem[];
            if (existing) {
                const clamped = Math.min(maxStock, existing.quantity + qty);
                next = current.map((i) =>
                    i.product_id === product.product_id
                        ? { ...i, ...product, quantity: clamped }
                        : i,
                );
            } else {
                next = [
                    ...current,
                    {
                        ...product,
                        quantity: Math.min(maxStock, Math.max(1, qty)),
                    },
                ];
            }

            writeCartToStorage(next);
            setItems(next);
        },
        [],
    );

    const updateQuantity = useCallback(
        (productId: number, newQuantity: number, maxStock?: number) => {
            const current = readCartFromStorage();
            if (newQuantity <= 0) {
                const next = current.filter((i) => i.product_id !== productId);
                writeCartToStorage(next);
                setItems(next);
                return;
            }

            const next = current.map((i) => {
                if (i.product_id !== productId) return i;
                const limit = maxStock ?? i.available_stock;
                return {
                    ...i,
                    available_stock: limit,
                    quantity: Math.min(
                        Math.max(1, newQuantity),
                        Math.max(1, limit),
                    ),
                };
            });

            writeCartToStorage(next);
            setItems(next);
        },
        [],
    );

    const removeItem = useCallback((productId: number) => {
        const next = readCartFromStorage().filter(
            (i) => i.product_id !== productId,
        );
        writeCartToStorage(next);
        setItems(next);
    }, []);

    const clearCart = useCallback(() => {
        clearCartStorage();
        setItems([]);
    }, []);

    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = Number(
        items.reduce((sum, i) => sum + i.price * i.quantity, 0).toFixed(2),
    );

    return {
        items,
        totalCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
    };
}
