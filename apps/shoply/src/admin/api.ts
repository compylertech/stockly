// local imports
import type { Popup, SavedPage, ShippingZone } from "@shoply/lib/storefront-types";
import type {
    AdminDiscountLink,
    AdminOrder,
    AdminOrdersView,
    AdminProductSummary,
    AdminSession,
    CreateDiscountLinkRequest,
    CreateOrderRequest,
    CreateOrderResult,
    CreateProductRequest,
    CreateProductVariant,
    ExchangeRate,
    AdminCollection,
    CollectionProduct,
    SaveCollectionRequest,
    AdminCustomer,
    AdminCustomerDetail,
    AdjustStockRequest,
    Broadcast,
    BroadcastRequest,
    EmailAudience,
    EmailLogRow,
    EmailTemplate,
    EmailTemplatePreview,
    EmailUsage,
    EmailVariableInfo,
    ProductImageOption,
    SaveEmailTemplateRequest,
    EmailKind,
    EmailBlock,
    PaystackConnectionTest,
    PaystackMode,
    PaystackSettings,
    ShopIdentity,
    SavePaystackKeysRequest,
    AdminStockMovement,
    AdminStockRow,
    AdminStockView,
    UpdateVariantRequest,
    SetExchangeRateRequest,
    OrderAlertSettings,
    OrderAlertSent,
    OrderEmailSent,
    OrderEmailPreview,
    CollectionLaunch,
    SaveLaunchRequest,
    MarkPaidRequest,
    ProductAttributes,
    ProductDetail,
    ProductPriceChange,
    ProductVariant,
    UpdateProductContent,
    UploadedImage,
    ShipOrderRequest,
    Subscriber,
    GiftCardAction,
    GiftCardDetail,
    GiftCardPage,
    GiftCardTotals,
    IssueGiftCardRequest,
} from "./types";

/**
 * Every call goes to the suite's server (the BFF), which adds the signed-in person's token and organisation. The page never holds
 * a token, and nothing here names a tenant: whoever is signed in sees their own shop.
 */
export const API_BASE = "/api/bff/shoply";

/** Who is signed in, for the few screens that print it. Set by the app once the server says. */
let current: AdminSession | null = null;
export const setCurrentSession = (session: AdminSession | null) => { current = session; };
export const loadSession = (): AdminSession | null => current;

function unwrap<T>(body: unknown): T {
    if (body && typeof body === "object" && "data" in body && "success" in body) {
        return (body as { data: T }).data;
    }
    return body as T;
}

function errorMessage(body: unknown, status: number): string {
    if (body && typeof body === "object") {
        const error = (body as { error?: { message?: string } }).error;
        if (error?.message) return error.message;
        const details = (body as { error?: { details?: Record<string, string> } }).error?.details;
        if (details) return Object.values(details).join(", ");
        const message = (body as { message?: string }).message;
        if (message) return message;
    }
    if (status === 401) return "Your session has expired. Please sign in again.";
    if (status === 403) return "This account is not an administrator.";
    return `Request failed (${status})`;
}

/** Thrown when the server rejects the token, so the UI can drop back to the login screen. */
export class UnauthorizedError extends Error {}

/** A non-401 error response, keeping the status so callers can tell "bad request" from "server hiccup". */
export class HttpError extends Error {
    constructor(message: string, readonly status: number, readonly code?: string, readonly details?: unknown) {
        super(message);
    }
}

async function request<T>(path: string, init: RequestInit, token?: string): Promise<T> {
    // The token argument stays so every call reads as before; the server decides who is asking.
    void token;
    const response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
            Accept: "application/json",
            // A file upload sets its own multipart boundary; forcing JSON here would break it.
            ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
            ...init.headers,
        },
    });

    const raw = await response.text();
    let body: unknown = null;
    if (raw) {
        try {
            body = JSON.parse(raw);
        } catch {
            body = null;
        }
    }

    if (!response.ok) {
        if (response.status === 401) throw new UnauthorizedError(errorMessage(body, 401));
        const error = (body && typeof body === "object" ? (body as { error?: { code?: string; details?: unknown } }).error : undefined);
        throw new HttpError(errorMessage(body, response.status), response.status, error?.code, error?.details);
    }

    return unwrap<T>(body);
}

/** A call to the core API through the server, for screens outside this file that need one. */
export const shoply = <T,>(path: string, init: RequestInit = { method: "GET" }): Promise<T> => request<T>(path, init);

export function fetchOrders(token: string, limit = 100): Promise<AdminOrdersView> {
    return request<AdminOrdersView>(`/api/v1/admin/storefront/orders?limit=${limit}`, { method: "GET" }, token);
}

/**
 * The dashboard, customer and product figures are computed from this list, so it asks for as
 * many orders as the server will give. If the server rejects that `limit` (a 400), fall back to
 * the 100 the portal always used; the Overview then says the figures cover recent orders only.
 * Other failures are not a limit problem, so they propagate to the retry in `withRetry`.
 */
export async function fetchAllOrders(token: string): Promise<AdminOrdersView> {
    try {
        return await fetchOrders(token, 500);
    } catch (err) {
        if (err instanceof HttpError && err.status === 400) return fetchOrders(token, 100);
        throw err;
    }
}

const RETRY_DELAYS_MS = [4000, 8000];

/**
 * The backend's first requests for a tenant can fail with a 500 (or a dropped connection) while
 * its database pool warms up. Retry those reads a couple of times; a 401 or any other 4xx is a
 * real answer and is never retried.
 */
export async function withRetry<T>(run: () => Promise<T>, onRetry: (attempt: number) => void, live: () => boolean): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await run();
        } catch (err) {
            const definite = err instanceof UnauthorizedError || (err instanceof HttpError && err.status < 500);
            if (definite || attempt >= RETRY_DELAYS_MS.length || !live()) throw err;
            onRetry(attempt + 1);
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
            if (!live()) throw err;
        }
    }
}

const DISCOUNT_BASE = "/api/v1/admin/storefront";

/** Hidden products (drafts, archived) are asked for too, or one could never be shown again. */
export function fetchAdminProducts(token: string): Promise<AdminProductSummary[]> {
    return request<AdminProductSummary[]>(`${DISCOUNT_BASE}/products?includeHidden=true`, { method: "GET" }, token);
}

// Product changes are never retried: like the order actions, a repeat after a timeout could act twice.

const productPath = (id: string, action: string) => `${DISCOUNT_BASE}/products/${encodeURIComponent(id)}/${action}`;

export function setProductVisible(token: string, id: string, visible: boolean): Promise<AdminProductSummary> {
    return request<AdminProductSummary>(productPath(id, "visibility"), { method: "PATCH", body: JSON.stringify({ visible }) }, token);
}

export function archiveProduct(token: string, id: string): Promise<AdminProductSummary> {
    return request<AdminProductSummary>(productPath(id, "archive"), { method: "POST" }, token);
}

export function updateProductPrices(token: string, id: string, prices: ProductPriceChange[]): Promise<AdminProductSummary> {
    return request<AdminProductSummary>(productPath(id, "prices"), { method: "PUT", body: JSON.stringify({ prices }) }, token);
}

export function updateVariant(token: string, id: string, patch: UpdateVariantRequest): Promise<unknown> {
    return request<unknown>(`${CATALOG_BASE}/variants/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(patch) }, token);
}

/** `search` matches name, email, phone and billing account number; newest buyer first. */
export function fetchCustomers(token: string, search = "", limit = 500): Promise<AdminCustomer[]> {
    const query = new URLSearchParams({ limit: String(limit), ...(search.trim() ? { search: search.trim() } : {}) });
    return request<AdminCustomer[]>(`${DISCOUNT_BASE}/customers?${query}`, { method: "GET" }, token);
}

export function fetchCustomer(token: string, clientId: string): Promise<AdminCustomerDetail> {
    return request<AdminCustomerDetail>(`${DISCOUNT_BASE}/customers/${encodeURIComponent(clientId)}`, { method: "GET" }, token);
}

export function fetchExchangeRates(token: string, includeHistory = false): Promise<ExchangeRate[]> {
    return request<ExchangeRate[]>(`${DISCOUNT_BASE}/exchange-rates${includeHistory ? "?includeHistory=true" : ""}`, { method: "GET" }, token);
}

export function setExchangeRate(token: string, payload: SetExchangeRateRequest): Promise<ExchangeRate> {
    return request<ExchangeRate>(`${DISCOUNT_BASE}/exchange-rates`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

// ---------- collections ----------

const COLLECTION_BASE = `${DISCOUNT_BASE}/collections`;

/** Every collection and product type, switched on or not, in the order they are shown. */
export function fetchCollections(token: string): Promise<AdminCollection[]> {
    return request<AdminCollection[]>(COLLECTION_BASE, { method: "GET" }, token);
}

export function createCollection(token: string, payload: SaveCollectionRequest): Promise<AdminCollection> {
    return request<AdminCollection>(COLLECTION_BASE, { method: "POST", body: JSON.stringify(payload) }, token);
}

export function updateCollection(token: string, id: string, payload: SaveCollectionRequest): Promise<AdminCollection> {
    return request<AdminCollection>(`${COLLECTION_BASE}/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

/** Only an empty collection can be deleted. */
export function deleteCollection(token: string, id: string): Promise<void> {
    return request<void>(`${COLLECTION_BASE}/${encodeURIComponent(id)}`, { method: "DELETE" }, token);
}

/** The collections in the order given; any left out keep their place after these. */
export function reorderCollections(token: string, ids: string[]): Promise<AdminCollection[]> {
    return request<AdminCollection[]>(`${COLLECTION_BASE}/order`, { method: "PUT", body: JSON.stringify({ ids }) }, token);
}

export function fetchCollectionProducts(token: string, id: string): Promise<CollectionProduct[]> {
    return request<CollectionProduct[]>(`${COLLECTION_BASE}/${encodeURIComponent(id)}/products`, { method: "GET" }, token);
}

export function addCollectionProducts(token: string, id: string, productIds: string[]): Promise<CollectionProduct[]> {
    return request<CollectionProduct[]>(`${COLLECTION_BASE}/${encodeURIComponent(id)}/products`, { method: "POST", body: JSON.stringify({ productIds }) }, token);
}

export function removeCollectionProduct(token: string, id: string, productId: string): Promise<CollectionProduct[]> {
    return request<CollectionProduct[]>(`${COLLECTION_BASE}/${encodeURIComponent(id)}/products/${encodeURIComponent(productId)}`, { method: "DELETE" }, token);
}

/** The product is in exactly these collections afterwards. */
export function setProductCollections(token: string, productId: string, collectionIds: string[]): Promise<void> {
    return request<void>(`${productPath(productId, "collections")}`, { method: "PUT", body: JSON.stringify({ collectionIds }) }, token);
}

/** The shop's shipping zones as saved, in the order they are tried. */
export function fetchShippingZones(token: string): Promise<ShippingZone[]> {
    return request<ShippingZone[]>(`${DISCOUNT_BASE}/shipping-zones`, { method: "GET" }, token);
}

/** Replaces every zone; one left out is removed. */
export function saveShippingZones(token: string, zones: ShippingZone[]): Promise<ShippingZone[]> {
    return request<ShippingZone[]>(`${DISCOUNT_BASE}/shipping-zones`, { method: "PUT", body: JSON.stringify({ zones }) }, token);
}

export function createProduct(token: string, payload: CreateProductRequest): Promise<AdminProductSummary> {
    return request<AdminProductSummary>(`${DISCOUNT_BASE}/products`, { method: "POST", body: JSON.stringify(payload) }, token);
}

export function addProductVariants(token: string, productId: string, variants: CreateProductVariant[]): Promise<AdminProductSummary> {
    return request<AdminProductSummary>(productPath(productId, "variants"), { method: "POST", body: JSON.stringify({ variants }) }, token);
}

export function fetchDiscountLinks(token: string): Promise<AdminDiscountLink[]> {
    return request<AdminDiscountLink[]>(`${DISCOUNT_BASE}/discount-links`, { method: "GET" }, token);
}

export function createDiscountLink(
    token: string,
    payload: CreateDiscountLinkRequest
): Promise<AdminDiscountLink> {
    return request<AdminDiscountLink>(
        `${DISCOUNT_BASE}/discount-links`,
        { method: "POST", body: JSON.stringify(payload) },
        token
    );
}

export function setDiscountLinkActive(
    token: string,
    id: string,
    active: boolean
): Promise<AdminDiscountLink> {
    return request<AdminDiscountLink>(
        `${DISCOUNT_BASE}/discount-links/${encodeURIComponent(id)}`,
        { method: "PATCH", body: JSON.stringify({ active }) },
        token
    );
}

// ---------- order actions ----------
// These change real orders (and, for a paid cancel, real money), so unlike the reads above they
// are never retried: a repeat after a timeout could act twice.

const ORDER_BASE = "/api/v1/admin/storefront/orders";
const orderPath = (orderNumber: string, action: string) => `${ORDER_BASE}/${encodeURIComponent(orderNumber)}/${action}`;

export function shipOrder(token: string, orderNumber: string, payload: ShipOrderRequest): Promise<AdminOrder> {
    return request<AdminOrder>(orderPath(orderNumber, "ship"), { method: "PATCH", body: JSON.stringify(payload) }, token);
}

export function cancelOrder(token: string, orderNumber: string, reason?: string): Promise<AdminOrder> {
    return request<AdminOrder>(orderPath(orderNumber, "cancel"), { method: "POST", body: JSON.stringify(reason ? { reason } : {}) }, token);
}

export function markOrderPaid(token: string, orderNumber: string, payload: MarkPaidRequest): Promise<AdminOrder> {
    return request<AdminOrder>(orderPath(orderNumber, "mark-paid"), { method: "POST", body: JSON.stringify(payload) }, token);
}

export function deliverOrder(token: string, orderNumber: string): Promise<AdminOrder> {
    return request<AdminOrder>(orderPath(orderNumber, "deliver"), { method: "POST" }, token);
}

export function createManualOrder(token: string, payload: CreateOrderRequest): Promise<CreateOrderResult> {
    return request<CreateOrderResult>(ORDER_BASE, { method: "POST", body: JSON.stringify(payload) }, token);
}

// ---------- product content and images ----------

const CATALOG_BASE = "/api/v1/catalog";

export function fetchProductDetail(token: string, id: string): Promise<ProductDetail> {
    return request<ProductDetail>(`${CATALOG_BASE}/products/${encodeURIComponent(id)}`, { method: "GET" }, token);
}

/** The variants come back as a plain array; a paged envelope is tolerated in case that changes. */
export async function fetchProductVariants(token: string, id: string): Promise<ProductVariant[]> {
    const result = await request<ProductVariant[] | { content: ProductVariant[] }>(`${CATALOG_BASE}/variants/by-product/${encodeURIComponent(id)}`, { method: "GET" }, token);
    return Array.isArray(result) ? result : result.content;
}

/** Text and storefront content only. Status, price and slug have their own endpoints, or none. */
export function updateProductContent(token: string, id: string, patch: UpdateProductContent): Promise<ProductDetail> {
    return request<ProductDetail>(`${CATALOG_BASE}/products/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(patch) }, token);
}

export type { ProductAttributes };

export function uploadImage(token: string, file: File): Promise<UploadedImage> {
    const form = new FormData();
    form.append("file", file);
    form.append("publicAccess", "true");
    return request<UploadedImage>("/api/v1/media/upload", { method: "POST", body: form }, token);
}

// ---------- inventory ----------

const STOCK_BASE = "/api/v1/admin/storefront/inventory";
const stockPath = (sku: string, action: string) => `${STOCK_BASE}/${encodeURIComponent(sku)}/${action}`;

/** Asking for the list also catches stock up with paid orders, so it is never behind. */
export function fetchStock(token: string, params: { status?: string; search?: string; page: number; size: number }): Promise<AdminStockView> {
    const query = new URLSearchParams({ page: String(params.page), size: String(params.size) });
    if (params.status) query.set("status", params.status);
    if (params.search?.trim()) query.set("search", params.search.trim());
    return request<AdminStockView>(`${STOCK_BASE}?${query}`, { method: "GET" }, token);
}

/** Every variant, fetched a page at a time: the screen groups them by product, which needs them all. */
export async function fetchAllStock(token: string): Promise<AdminStockRow[]> {
    const size = 200;
    const first = await fetchStock(token, { page: 0, size });
    const rows = [...first.items];
    for (let page = 1; rows.length < first.total && page < 50; page++) {
        const next = await fetchStock(token, { page, size });
        if (!next.items.length) break;
        rows.push(...next.items);
    }
    return rows;
}

// Stock changes are never retried: a repeat after a timeout would add or remove the units twice.

export function adjustStock(token: string, sku: string, payload: AdjustStockRequest): Promise<AdminStockRow> {
    return request<AdminStockRow>(stockPath(sku, "adjust"), { method: "POST", body: JSON.stringify(payload) }, token);
}

export function setStockThreshold(token: string, sku: string, threshold: number): Promise<AdminStockRow> {
    return request<AdminStockRow>(stockPath(sku, "threshold"), { method: "PUT", body: JSON.stringify({ threshold }) }, token);
}

export function fetchStockMovements(token: string, sku: string): Promise<AdminStockMovement[]> {
    return request<AdminStockMovement[]>(`${stockPath(sku, "movements")}?limit=200`, { method: "GET" }, token);
}

/** The CSV needs the sign-in header, so it is fetched and handed to the browser as a file. */
export async function downloadStockCsv(token: string): Promise<void> {
    void token;
    const response = await fetch(`${API_BASE}${STOCK_BASE}/export`);
    if (response.status === 401) throw new UnauthorizedError("Your session has expired. Please sign in again.");
    if (!response.ok) throw new HttpError(`Export failed (${response.status})`, response.status);
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "stock.csv";
    link.click();
    URL.revokeObjectURL(url);
}

/** Variants that are out or low, for the Overview badge. A single small request. */
export async function fetchStockAlerts(token: string): Promise<{ low: number; out: number }> {
    const view = await request<AdminStockView>(`${STOCK_BASE}?page=0&size=1`, { method: "GET" }, token);
    return { low: view.summary.low, out: view.summary.out };
}

// ---------- payments: the shop's own Paystack keys ----------
// Every change here moves where real money goes, so none of these is ever retried.

const SHOP_BASE = "/api/v1/admin/storefront/shop";

export function fetchShopIdentity(token: string): Promise<ShopIdentity> {
    return request<ShopIdentity>(SHOP_BASE, { method: "GET" }, token);
}

/** Replaces the shop's short name and logo; a blank value clears it. */
export function saveShopIdentity(token: string, payload: { shopName: string; logoUrl: string }): Promise<ShopIdentity> {
    return request<ShopIdentity>(SHOP_BASE, { method: "PUT", body: JSON.stringify(payload) }, token);
}

const PAYSTACK_BASE = "/api/v1/admin/payment-providers/paystack";

export function fetchPaystackSettings(token: string): Promise<PaystackSettings> {
    return request<PaystackSettings>(PAYSTACK_BASE, { method: "GET" }, token);
}

export function savePaystackKeys(token: string, mode: PaystackMode, payload: SavePaystackKeysRequest): Promise<PaystackSettings> {
    return request<PaystackSettings>(`${PAYSTACK_BASE}/credentials/${mode}`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

export function activatePaystackKeys(token: string, mode: PaystackMode): Promise<PaystackSettings> {
    return request<PaystackSettings>(`${PAYSTACK_BASE}/credentials/${mode}/activate`, { method: "POST" }, token);
}

export function deactivatePaystackKeys(token: string): Promise<PaystackSettings> {
    return request<PaystackSettings>(`${PAYSTACK_BASE}/deactivate`, { method: "POST" }, token);
}

export function testPaystackKeys(token: string, mode: PaystackMode): Promise<PaystackConnectionTest> {
    return request<PaystackConnectionTest>(`${PAYSTACK_BASE}/credentials/${mode}/test`, { method: "POST" }, token);
}

export function removePaystackKeys(token: string, mode: PaystackMode): Promise<PaystackSettings> {
    return request<PaystackSettings>(`${PAYSTACK_BASE}/credentials/${mode}`, { method: "DELETE" }, token);
}

// ---------- editable customer emails ----------
// Changes to emails, and anything that sends, are never retried: a repeat could email people twice.

const EMAIL_BASE = "/api/v1/admin/storefront/email-templates";
const emailPath = (key: string, action = "") => `${EMAIL_BASE}/${encodeURIComponent(key)}${action}`;

export const fetchEmailTemplates = (token: string) => request<EmailTemplate[]>(EMAIL_BASE, { method: "GET" }, token);
export const fetchEmailTemplate = (token: string, key: string) => request<EmailTemplate>(emailPath(key), { method: "GET" }, token);
export const fetchEmailVariables = (token: string) => request<EmailVariableInfo[]>(`${EMAIL_BASE}/variables`, { method: "GET" }, token);
export const createEmailTemplate = (token: string, payload: SaveEmailTemplateRequest) =>
    request<EmailTemplate>(EMAIL_BASE, { method: "POST", body: JSON.stringify(payload) }, token);
export const updateEmailTemplate = (token: string, key: string, payload: SaveEmailTemplateRequest) =>
    request<EmailTemplate>(emailPath(key), { method: "PUT", body: JSON.stringify(payload) }, token);
export const duplicateEmailTemplate = (token: string, key: string) => request<EmailTemplate>(emailPath(key, "/duplicate"), { method: "POST" }, token);
export const deleteEmailTemplate = (token: string, key: string) => request<void>(emailPath(key), { method: "DELETE" }, token);

/** The email as it is being edited (saved or not), filled in with sample details. */
export const previewEmailTemplate = (token: string, payload: { kind: EmailKind; subject: string; blocks: EmailBlock[] }) =>
    request<EmailTemplatePreview>(`${EMAIL_BASE}/preview`, { method: "POST", body: JSON.stringify(payload) }, token);

export const fetchProductImages = (token: string, productId: string) =>
    request<ProductImageOption[]>(`${EMAIL_BASE}/products/${encodeURIComponent(productId)}/images`, { method: "GET" }, token);
export const fetchProductEmailUsage = (token: string, productId: string) =>
    request<EmailUsage[]>(`${EMAIL_BASE}/usage/products/${encodeURIComponent(productId)}`, { method: "GET" }, token);

export const sendEmailTemplateTest = (token: string, key: string, to: string) =>
    request<EmailLogRow>(emailPath(key, "/test"), { method: "POST", body: JSON.stringify({ to }) }, token);
export const fetchEmailAudiences = (token: string) => request<EmailAudience[]>(`${EMAIL_BASE}/audiences`, { method: "GET" }, token);
export const startEmailBroadcast = (token: string, key: string, payload: BroadcastRequest) =>
    request<Broadcast>(emailPath(key, "/send"), { method: "POST", body: JSON.stringify(payload) }, token);
export const fetchEmailBroadcast = (token: string, batchId: string) =>
    request<Broadcast>(`${EMAIL_BASE}/batches/${encodeURIComponent(batchId)}`, { method: "GET" }, token);
/** Sends a failed automatic order email again. Never retried by the client: a repeat could email the customer twice. */
export const resendEmail = (token: string, logId: string) =>
    request<EmailLogRow>(`${EMAIL_BASE}/log/${encodeURIComponent(logId)}/resend`, { method: "POST" }, token);

export const fetchEmailLog = (token: string, key?: string, limit = 100) => {
    const q = new URLSearchParams({ limit: String(limit), ...(key ? { key } : {}) });
    return request<EmailLogRow[]>(`${EMAIL_BASE}/log?${q}`, { method: "GET" }, token);
};

export const fetchSubscribers = (token: string) => request<Subscriber[]>("/api/v1/admin/storefront/subscribers", { method: "GET" }, token);

// ---------- gift cards ----------
// Anything that moves money or sends is never retried here, except that a repeat carries the same requestId.

const CARD_BASE = "/api/v1/admin/storefront/gift-cards";

/** `q` goes in the address, so a whole card code must never be passed as it. */
export const fetchGiftCards = (token: string, filter: { status?: string; q?: string; page: number; size: number }) => {
    const query = new URLSearchParams({ page: String(filter.page), size: String(filter.size), ...(filter.status ? { status: filter.status } : {}), ...(filter.q ? { q: filter.q } : {}) });
    return request<GiftCardPage>(`${CARD_BASE}?${query}`, { method: "GET" }, token);
};
export const fetchGiftCardTotals = (token: string) => request<GiftCardTotals[]>(`${CARD_BASE}/totals`, { method: "GET" }, token);
export const fetchGiftCardDetail = (token: string, id: string) => request<GiftCardDetail>(`${CARD_BASE}/${encodeURIComponent(id)}`, { method: "GET" }, token);

/** A double click can be answered 409 for the second request; sending it again returns the first result. */
async function once<T>(run: () => Promise<T>): Promise<T> {
    try {
        return await run();
    } catch (err) {
        if (!(err instanceof HttpError && err.code === "DUPLICATE_RESOURCE")) throw err;
        await new Promise((resolve) => setTimeout(resolve, 800));
        return run();
    }
}

export const issueGiftCard = (token: string, payload: IssueGiftCardRequest) =>
    once(() => request<GiftCardDetail>(CARD_BASE, { method: "POST", body: JSON.stringify(payload) }, token));

export const giftCardAction = (token: string, id: string, action: GiftCardAction, body: Record<string, unknown>) => {
    const run = () => request<GiftCardDetail>(`${CARD_BASE}/${encodeURIComponent(id)}/${action}`, { method: "POST", body: JSON.stringify(body) }, token);
    return body.requestId ? once(run) : run();
};

/** Every pop-up as saved, on or off. */
export function fetchPopupList(token: string): Promise<Popup[]> {
    return request<Popup[]>(`${DISCOUNT_BASE}/popups`, { method: "GET" }, token);
}

/** Replaces all pop-ups. One left out is removed; one sent back with its id is updated. */
export function savePopupList(token: string, popups: Popup[]): Promise<Popup[]> {
    return request<Popup[]>(`${DISCOUNT_BASE}/popups`, { method: "PUT", body: JSON.stringify({ popups }) }, token);
}

/** The written pages the shop has edited. A page not listed still shows the storefront's built-in text. */
export function fetchSavedPages(token: string): Promise<SavedPage[]> {
    return request<SavedPage[]>(`${DISCOUNT_BASE}/pages`, { method: "GET" }, token);
}

export interface SavePageBody {
    sections?: { title: string; body: string }[];
    groups?: { title: string; items: { question: string; answer: string }[] }[];
    footer?: string[];
    dates?: string[];
    fields?: Record<string, string>;
    lists?: Record<string, { title: string; body: string }[]>;
}

export function saveSavedPage(token: string, slug: string, body: SavePageBody): Promise<SavedPage> {
    return request<SavedPage>(`${DISCOUNT_BASE}/pages/${encodeURIComponent(slug)}`, { method: "PUT", body: JSON.stringify(body) }, token);
}

/** Deletes the shop's version, so the page goes back to the built-in text. */
export function revertSavedPage(token: string, slug: string): Promise<void> {
    return request<void>(`${DISCOUNT_BASE}/pages/${encodeURIComponent(slug)}`, { method: "DELETE" }, token);
}


// ---------- collection launches ----------

const LAUNCH_BASE = `${DISCOUNT_BASE}/launches`;

export function fetchLaunches(token: string): Promise<CollectionLaunch[]> {
    return request<CollectionLaunch[]>(LAUNCH_BASE, { method: "GET" }, token);
}

export function createLaunch(token: string, payload: SaveLaunchRequest): Promise<CollectionLaunch> {
    return request<CollectionLaunch>(LAUNCH_BASE, { method: "POST", body: JSON.stringify(payload) }, token);
}

export function updateLaunch(token: string, id: string, payload: SaveLaunchRequest): Promise<CollectionLaunch> {
    return request<CollectionLaunch>(`${LAUNCH_BASE}/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

export function cancelLaunch(token: string, id: string): Promise<CollectionLaunch> {
    return request<CollectionLaunch>(`${LAUNCH_BASE}/${encodeURIComponent(id)}/cancel`, { method: "POST" }, token);
}

export function deleteLaunch(token: string, id: string): Promise<void> {
    return request<void>(`${LAUNCH_BASE}/${encodeURIComponent(id)}`, { method: "DELETE" }, token);
}

/** Makes the products live now instead of at the scheduled time. */
export function launchNow(token: string, id: string): Promise<CollectionLaunch> {
    return request<CollectionLaunch>(`${LAUNCH_BASE}/${encodeURIComponent(id)}/launch-now`, { method: "POST" }, token);
}

/** Sends the email now to everyone who signed up through the campaign. Only once the products are live. */
export function sendLaunchEmail(token: string, id: string): Promise<CollectionLaunch> {
    return request<CollectionLaunch>(`${LAUNCH_BASE}/${encodeURIComponent(id)}/send-email`, { method: "POST" }, token);
}

export function testLaunchEmail(token: string, id: string, to: string): Promise<unknown> {
    return request<unknown>(`${LAUNCH_BASE}/${encodeURIComponent(id)}/test-email`, { method: "POST", body: JSON.stringify({ to }) }, token);
}

// ---------- new order alerts ----------

/** Whether the shop is emailed when an order is paid, and where. */
export function fetchOrderAlerts(token: string): Promise<OrderAlertSettings> {
    return request<OrderAlertSettings>(`${DISCOUNT_BASE}/order-alerts`, { method: "GET" }, token);
}

export function saveOrderAlerts(token: string, payload: { enabled: boolean; email: string }): Promise<OrderAlertSettings> {
    return request<OrderAlertSettings>(`${DISCOUNT_BASE}/order-alerts`, { method: "PUT", body: JSON.stringify(payload) }, token);
}

/** The same email as the automatic one, for any order now, whatever its payment status. */
export function sendOrderAlert(token: string, orderNumber: string): Promise<OrderAlertSent> {
    return request<OrderAlertSent>(`${ORDER_BASE}/${encodeURIComponent(orderNumber)}/alert`, { method: "POST" }, token);
}

// ---------- emailing the customer of an order ----------

/** The shop's own message to an order's customer, sent now as an order email. {{firstName}}, {{orderNumber}} and the like are filled in. */
/** The message drawn exactly as the customer would get it, without sending anything. */
export function previewOrderEmail(token: string, orderNumber: string, payload: { subject: string; message: string; includeSummary: boolean; payButton?: boolean }, signal?: AbortSignal): Promise<OrderEmailPreview> {
    return request<OrderEmailPreview>(`${ORDER_BASE}/${encodeURIComponent(orderNumber)}/email/preview`, { method: "POST", body: JSON.stringify(payload), signal }, token);
}

export function emailOrderCustomer(token: string, orderNumber: string, payload: { subject: string; message: string; includeSummary: boolean; payButton?: boolean }): Promise<OrderEmailSent> {
    return request<OrderEmailSent>(`${ORDER_BASE}/${encodeURIComponent(orderNumber)}/email`, { method: "POST", body: JSON.stringify(payload) }, token);
}
